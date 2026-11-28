"""Rashifal (horoscope) content — fully API-driven, no manual-entry path.

Two layers, both writing the same `Rashifal` model:

1. `fetch_and_save_rashifal` — the real daily job (run via the `fetch_rashifal`
   management command / cron, and kicked off in the background by the API the
   first time a day's readings are requested — see `refresh_in_background`).
   Calls a live public horoscope API per sign — freehoroscopeapi.com first,
   api-ninjas.com/v1/horoscope as a fallback if that fails (daily readings
   only; it has no weekly/monthly period) — for `prediction_en`. Neither API
   returns Nepali text, so `prediction_np` always comes from the template
   generator below (2).
2. `generate_prediction` / `ensure_rashifal_for_date` — a deterministic
   template generator with no network calls. It's the safety net the DRF view
   uses on every request (`RashifalViewSet.get_queryset`) so a reader is never
   served an empty page while waiting for the daily job to run, and it's the
   only source for `prediction_np`, since no free Nepali astrology API exists.

`fetch_and_save_rashifal` always refreshes a row (`update_or_create`); the
self-heal path in (2) only ever fills gaps it finds missing.
"""

import hashlib
import logging
import os
import random
import threading
import time
from datetime import timedelta

import nepali_datetime
import requests
from django.conf import settings
from django.db import connection
from django.utils import timezone

from .models import Rashifal

logger = logging.getLogger(__name__)

NEPAL_UTC_OFFSET = timedelta(hours=5, minutes=45)

FREE_HOROSCOPE_API_BASE = 'https://freehoroscopeapi.com/api/v1/get-horoscope'
API_NINJAS_URL = 'https://api.api-ninjas.com/v1/horoscope'
API_NINJAS_KEY_ENV = 'HOROSCOPE_API_NINJAS_KEY'
REQUEST_TIMEOUT_SECONDS = 10
# One run asks for 36 readings; once the API has failed this many times in a
# row it is treated as down and the rest of the run uses the generator.
MAX_CONSECUTIVE_FAILURES = 3
# How long to wait before the API tries a background refresh again for the same day.
BACKGROUND_RETRY_SECONDS = 60 * 60

ALL_PERIODS = ('daily', 'weekly', 'monthly')

SIGN_TO_ENGLISH = {
    'mesh': 'aries',
    'brish': 'taurus',
    'mithun': 'gemini',
    'karkat': 'cancer',
    'simha': 'leo',
    'kanya': 'virgo',
    'tula': 'libra',
    'brischik': 'scorpio',
    'dhanu': 'sagittarius',
    'makar': 'capricorn',
    'kumbha': 'aquarius',
    'meen': 'pisces',
}


# --- Live horoscope APIs (English text) -------------------------------------

def _fetch_primary(sign_en: str, period: str) -> str | None:
    """freehoroscopeapi.com — free, no API key. Response shape:
    {"data": {"date": ..., "period": ..., "sign": ..., "horoscope": "..."}}."""
    url = f'{FREE_HOROSCOPE_API_BASE}/{period}'
    try:
        response = requests.get(url, params={'sign': sign_en}, timeout=REQUEST_TIMEOUT_SECONDS)
        response.raise_for_status()
        text = response.json()['data']['horoscope']
        return text.strip() or None
    except (requests.RequestException, KeyError, TypeError, ValueError) as exc:
        logger.warning('rashifal: freehoroscopeapi.com failed for %s/%s: %s', sign_en, period, exc)
        return None


def _fetch_fallback(sign_en: str, period: str) -> str | None:
    """API Ninjas — needs HOROSCOPE_API_NINJAS_KEY (a free key from
    api-ninjas.com), and only ever serves a daily reading."""
    if period != 'daily':
        return None
    api_key = os.environ.get(API_NINJAS_KEY_ENV)
    if not api_key:
        return None
    try:
        response = requests.get(
            API_NINJAS_URL,
            params={'zodiac': sign_en},
            headers={'X-Api-Key': api_key},
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        text = response.json().get('horoscope')
        return text.strip() if text else None
    except (requests.RequestException, ValueError) as exc:
        logger.warning('rashifal: API Ninjas fallback failed for %s/%s: %s', sign_en, period, exc)
        return None


def fetch_live_prediction(sign: str, period: str) -> tuple[str, str] | None:
    """(prediction_en, source) from a real horoscope API, trying the primary
    then the fallback, or None if both failed / the fallback has no key set."""
    sign_en = SIGN_TO_ENGLISH[sign]

    text = _fetch_primary(sign_en, period)
    if text:
        return text, Rashifal.Source.FREE_HOROSCOPE_API

    text = _fetch_fallback(sign_en, period)
    if text:
        return text, Rashifal.Source.API_NINJAS

    return None


# --- Template generator (Nepali text, and English when no API answers) -------

# One (Nepali, English) pair is picked per category, per reading.
CATEGORY_SENTENCES = {
    'mind': (
        ('आत्मविश्वास बढ्नेछ र निर्णयमा स्पष्टता आउनेछ।', 'Your confidence grows and decisions become clearer.'),
        ('मन शान्त रहनेछ र सोचमा प्रस्टता आउनेछ।', 'Your mind stays calm, bringing clarity of thought.'),
        ('नयाँ योजना बनाउने उत्साह बढ्नेछ।', 'Enthusiasm grows for making new plans.'),
        ('आत्मसमीक्षाले सही बाटो देखाउनेछ।', 'Self-reflection points you toward the right path.'),
        ('सकारात्मक सोचले दिनलाई सहज बनाउनेछ।', 'Positive thinking makes the day easier.'),
        ('धैर्यता राख्दा राम्रो नतिजा मिल्नेछ।', 'Staying patient brings a good outcome.'),
    ),
    'finance_income': (
        ('आर्थिक पक्षमा राम्रो खबर सुन्न पाइनेछ।', 'Expect good news on the financial front.'),
        ('आर्थिक निर्णयमा स्पष्टता रहनेछ।', 'Financial decisions stay clear.'),
        ('आर्थिक रूपमा आम्दानी बढाउने नयाँ बाटो खुल्नेछ।', 'A new path to higher income opens up.'),
        ('लगानीमा राम्रो अवसर देखा पर्नेछ।', 'A good investment opportunity appears.'),
        ('आर्थिक योजना अझ स्पष्ट हुनेछ।', 'Your financial plans become clearer.'),
    ),
    'work_opportunity': (
        ('व्यापारमा पुरानो सम्पर्कबाट लाभ मिल्नेछ।', 'Business benefits from an old contact.'),
        ('कार्यक्षेत्रमा भरोसा बढ्नेछ।', 'Trust grows at work.'),
        ('कार्यक्षेत्रमा आफ्नो क्षमता देखाउने मौका प्राप्त हुनेछ।', 'A chance comes to show your ability at work.'),
        ('सहकर्मीको साथले काम सहज हुनेछ।', 'Support from a colleague makes work easier.'),
        ('व्यवसायमा ग्राहकको विश्वास बढ्नेछ।', "Business gains a customer's trust."),
    ),
    'family_decision': (
        ('परिवारमा तपाईंको निर्णयलाई महत्व दिइनेछ।', 'Your decision carries weight at home.'),
        ('घरका सदस्यहरूले तपाईंको कुरा वजनका साथ सुन्नेछन्।', 'Family members listen to you with real regard.'),
        ('पारिवारिक निर्णयमा तपाईंको राय प्रधान हुनेछ।', 'Your opinion leads the way in a family decision.'),
        ('घरको जिम्मेवारी सम्हाल्दा परिवारको साथ मिल्नेछ।', 'Family support stands behind you as you take on responsibility at home.'),
    ),
    'health': (
        ('स्वास्थ्य सामान्य राम्रो रहनेछ।', 'Health stays generally good.'),
        ('निद्रा राम्रो राख्नुहोस्।', 'Get good sleep tonight.'),
        ('थकानलाई बेवास्ता नगर्नुहोस्।', "Don't ignore fatigue."),
        ('हल्का व्यायाम लाभदायक हुनेछ।', 'Light exercise helps today.'),
        ('आरामले शरीरलाई फाइदा पुर्‍याउनेछ।', 'Rest does the body good.'),
        ('खानपानमा ध्यान दिनुहोस्।', 'Pay attention to your diet.'),
    ),
    'work_resume': (
        ('लामो समयदेखि रोकिएको कामलाई अघि बढाउने अवसर मिल्न सक्छ।', "An opportunity appears to move forward on work that's been stuck for a while."),
        ('अड्किएको काम फेरि गति लिन थाल्नेछ।', 'Something that had stalled picks up momentum again.'),
        ('पेन्डिङ रहेको जिम्मेवारी टुंग्याउने मौका आउनेछ।', 'A chance comes to finally close out a pending responsibility.'),
        ('रोकिएको प्रोजेक्ट फेरि सुरु गर्ने बाटो खुल्नेछ।', 'A stalled project finds a way to restart.'),
    ),
    'finance_recovery': (
        ('रोकिएको रकम हात परेपछि केही आर्थिक सहजता महसुस हुनेछ।', 'Money that has been held up finally comes through, easing things financially.'),
        ('बाँकी रहेको भुक्तानी फिर्ता आउने सम्भावना छ।', 'An outstanding payment is likely to be returned.'),
        ('पुरानो लगानीबाट अपेक्षित प्रतिफल आउन सक्छ।', 'An old investment may start paying off as expected.'),
        ('अड्किएको पैसा फिर्ता पाउँदा राहत मिल्नेछ।', 'Relief comes when stuck money finally comes back.'),
    ),
    'distant_news': (
        ('टाढाबाट आएको खबरले उत्साह थप्नेछ।', 'News from afar lifts your spirits.'),
        ('परदेशमा रहेको आफन्तबाट राम्रो समाचार आउनेछ।', 'Good news arrives from a relative living far away.'),
        ('टाढाको कसैको सम्पर्कले मन खुसी बनाउनेछ।', 'Hearing from someone far away brightens your mood.'),
        ('बाहिरबाट आएको जानकारीले नयाँ अवसर देखाउनेछ।', 'Information from outside points you toward a new opportunity.'),
    ),
    'romance': (
        ('प्रेम सम्बन्धमा पुरानो गलतफहमी हट्ने सम्भावना छ।', 'An old misunderstanding in your romantic relationship is likely to clear up.'),
        ('मायालु सम्बन्धमा नजिकपन बढ्नेछ।', 'Closeness grows in a romantic relationship.'),
        ('प्रेम जीवनमा रोमाञ्चक क्षण आउन सक्छ।', 'A romantic, memorable moment may come your way.'),
        ('मनको कुरा राख्दा सम्बन्धमा स्पष्टता आउनेछ।', 'Speaking your mind brings clarity to a relationship.'),
    ),
    'marriage': (
        ('दाम्पत्य जीवनमा एकअर्कालाई समय दिन सके आत्मीयता बढ्नेछ।', 'Making time for each other deepens closeness in married life.'),
        ('जीवनसाथीसँगको समझदारी अझ मजबुत हुनेछ।', 'Understanding with your spouse grows even stronger.'),
        ('घरगृहस्थीमा एकअर्काको साथले सहज महसुस हुनेछ।', "Having each other's support makes home life feel easier."),
        ('वैवाहिक जीवनमा सानोतिनो असहमति सहजै सुल्झिनेछ।', 'A small disagreement in married life resolves itself easily.'),
    ),
    'students': (
        ('विद्यार्थीले मेहनतअनुसार राम्रो परिणाम प्राप्त गर्न सक्नेछन्।', 'Students see results that match their effort.'),
        ('पढाइमा एकाग्रता बढ्नेछ र नतिजा राम्रो आउनेछ।', 'Focus in studies improves, bringing good results.'),
        ('परीक्षा वा प्रतियोगितामा राम्रो प्रदर्शन गर्न सकिनेछ।', 'A strong performance is possible in an exam or competition.'),
        ('नयाँ विषय सिक्ने रुचि बढ्नेछ।', 'Interest grows in learning something new.'),
    ),
    'government': (
        ('सरकारी वा कागजी काममा केही ढिलाइ भए पनि समाधानतर्फ जानेछ।', 'A government or paperwork matter moves toward resolution, even with some delay.'),
        ('अड्किएको कागजी प्रक्रिया अगाडि बढ्नेछ।', 'A stalled paperwork process moves forward.'),
        ('सरकारी काममा लामो पर्खाइपछि प्रगति देखिनेछ।', 'Progress shows on a government matter after a long wait.'),
        ('कानुनी वा प्रशासनिक काम टुंगिने बाटोमा जानेछ।', 'A legal or administrative task heads toward closure.'),
    ),
    'religious': (
        ('महिनाको मध्यतिर आएको धार्मिक अवसरले मनमा राम्रो परिवर्तन गराउन सक्छ।', 'A religious occasion around the middle of the month brings a positive shift in mindset.'),
        ('महिनाको मध्यतिर गरिने पूजा वा व्रतले मनमा शान्ति दिनेछ।', 'A ritual or fast observed mid-month brings peace of mind.'),
        ('महिनाको मध्यतिर पारिवारिक चाडपर्वले घरमा खुसी ल्याउनेछ।', 'A family festival around mid-month brings joy to the home.'),
        ('महिनाको मध्यतिर कुनै धार्मिक भेटघाटले सकारात्मक ऊर्जा दिनेछ।', 'A religious gathering around mid-month brings positive energy.'),
    ),
    'confidence': (
        ('आफ्नो निर्णयमा आत्मविश्वास राख्दा अघि बढ्न सजिलो हुनेछ।', 'Trusting your own decisions makes it easier to move forward.'),
        ('आत्मविश्वासका साथ अघि बढ्दा बाटो सहज बन्नेछ।', 'Moving ahead with confidence smooths the way.'),
        ('आफ्नै क्षमतामाथि विश्वास गर्दा नतिजा राम्रो आउनेछ।', 'Believing in your own ability brings a good outcome.'),
        ('मनमा दृढता राख्दा हरेक काम सहज हुनेछ।', 'Holding firm in your mind makes every task easier.'),
    ),
    'old_effort': (
        ('पुरानो प्रयासको परिणाम महिनाको उत्तरार्धमा देखिन थाल्नेछ।', 'Results from an old effort start showing in the latter half of the month.'),
        ('महिनाको उत्तरार्धमा लामो समयदेखिको मेहनतले फल दिन थाल्नेछ।', 'Long-standing hard work starts paying off in the latter half of the month.'),
        ('महिनाको उत्तरार्धमा गरेको लगानी वा प्रयासको सकारात्मक असर देखिनेछ।', 'A positive effect from an earlier investment or effort shows up in the latter half of the month.'),
        ('महिनाको उत्तरार्धमा बिर्सिसकेको कुनै काम अचानक टुंगिनेछ।', "Something you'd almost forgotten about suddenly gets resolved in the latter half of the month."),
    ),
    'completion': (
        ('महिनाको अन्त्यतिर कुनै महत्वपूर्ण काम पूरा हुनाले मनमा सन्तुष्टि मिल्नेछ।', 'Completing an important task near month-end brings real satisfaction.'),
        ('महिनाको अन्त्यतिर रोकिएको काम टुंगिँदा राहत महसुस हुनेछ।', 'Relief comes as a stalled task finally wraps up near month-end.'),
        ('महिनाको अन्त्यतिर कुनै लक्ष्य पूरा भएको खुसी मिल्नेछ।', 'There is joy in reaching a goal by the end of the month.'),
        ('महिनाको अन्त्यतिर मनमा सन्तोष दिने कुनै समाचार आउनेछ।', 'News that brings peace of mind arrives near the end of the month.'),
    ),
    'home_harmony': (
        ('घरायसी वातावरणमा आपसी समझदारी बढ्नेछ।', 'Mutual understanding grows in the home environment.'),
        ('घरमा सबैबीच सामन्जस्यता कायम रहनेछ।', 'Harmony holds steady among everyone at home.'),
        ('घरायसी विषयमा सल्लाह गर्दा समाधान सजिलै निस्कनेछ।', 'Talking through a household matter makes the solution come easily.'),
        ('घरको वातावरण पहिलेभन्दा हल्का र खुसी हुनेछ।', 'The mood at home feels lighter and happier than before.'),
    ),
}

# Which categories a reading covers, in order — a longer period reads longer.
PERIOD_CATEGORIES = {
    'daily': ('mind', 'work_opportunity', 'finance_income', 'family_decision', 'health'),
    'weekly': (
        'mind', 'work_resume', 'work_opportunity', 'finance_income', 'finance_recovery',
        'family_decision', 'distant_news', 'romance', 'health',
    ),
    'monthly': (
        'mind', 'work_resume', 'work_opportunity', 'finance_income', 'finance_recovery',
        'family_decision', 'home_harmony', 'distant_news', 'romance', 'marriage', 'students',
        'government', 'religious', 'confidence', 'old_effort', 'completion',
    ),
}

PERIODS_WITH_LUCKY_LINE = ('daily', 'weekly')

LUCKY_COLORS = (
    ('रातो', 'red'),
    ('हरियो', 'green'),
    ('आकाशे', 'sky blue'),
    ('सेतो', 'white'),
    ('सुन्तला', 'orange'),
    ('पहेंलो', 'yellow'),
    ('गुलाबी', 'pink'),
    ('नीलो', 'blue'),
    ('बैजनी', 'violet'),
    ('खैरो', 'brown'),
)

PERIOD_TEXT = {
    'daily': {'lucky_np': 'आजको', 'lucky_en': "Today's", 'lead_np': '', 'lead_en': ''},
    'weekly': {'lucky_np': 'यस हप्ताको', 'lucky_en': "This week's", 'lead_np': 'यो हप्ता ', 'lead_en': 'This week, '},
    # The monthly Nepali lead names the BS month instead — see generate_prediction.
    'monthly': {'lucky_np': 'यस महिनाको', 'lucky_en': "This month's", 'lead_np': '', 'lead_en': 'This month, '},
}

BS_MONTH_NAMES_NP = (
    'वैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कात्तिक', 'मंसिर', 'पुस', 'माघ', 'फागुन', 'चैत',
)


def today_in_nepal():
    """AD date as seen in Nepal (UTC+05:45), independent of the server's own timezone."""
    return (timezone.now() + NEPAL_UTC_OFFSET).date()


def _bs_month_name_np(for_date) -> str:
    """The Nepali BS month name (e.g. "असोज") that `for_date` (an AD date)
    falls in — used only to lead a monthly reading ("असोज महिनामा...")."""
    bs = nepali_datetime.date.from_datetime_date(for_date)
    return BS_MONTH_NAMES_NP[bs.month - 1]


def _period_key(period: str, for_date) -> str:
    """What a reading is "for": the day, the week (from its Monday, the way
    the live API dates a weekly reading) or the BS month. Every day inside the
    same week/month maps to the same key, so a weekly reading doesn't change
    from one day to the next."""
    if period == 'weekly':
        return (for_date - timedelta(days=for_date.weekday())).isoformat()
    if period == 'monthly':
        bs = nepali_datetime.date.from_datetime_date(for_date)
        return f'{bs.year}-{bs.month:02d}'
    return for_date.isoformat()


def generate_prediction(sign: str, period: str, for_date) -> tuple[str, str]:
    """Deterministic (prediction_np, prediction_en) for one sign/period/date —
    same inputs always produce the same reading, different inputs (almost)
    always produce a different one. Length/depth scales with `period` — see
    PERIOD_CATEGORIES above."""
    seed = f'{sign}:{period}:{_period_key(period, for_date)}'
    rng = random.Random(int(hashlib.sha256(seed.encode()).hexdigest(), 16))
    period_text = PERIOD_TEXT[period]
    lead_np = f'{_bs_month_name_np(for_date)} महिनामा ' if period == 'monthly' else period_text['lead_np']
    lead_en = period_text['lead_en']

    sentences_np = []
    sentences_en = []
    for index, category in enumerate(PERIOD_CATEGORIES[period]):
        np_text, en_text = rng.choice(CATEGORY_SENTENCES[category])
        if index == 0:
            np_text = f'{lead_np}{np_text}'
            if lead_en:
                en_text = f'{lead_en}{en_text[0].lower()}{en_text[1:]}'
        sentences_np.append(np_text)
        sentences_en.append(en_text)

    if period in PERIODS_WITH_LUCKY_LINE:
        color_np, color_en = rng.choice(LUCKY_COLORS)
        number = rng.randrange(1, 10)
        sentences_np.append(f'{period_text["lucky_np"]} शुभ रंग {color_np} हो भने शुभ अंक {number} रहेको छ।')
        sentences_en.append(f'{period_text["lucky_en"]} lucky color is {color_en} and the lucky number is {number}.')

    return ' '.join(sentences_np), ' '.join(sentences_en)


def ensure_rashifal_for_date(for_date=None, periods=ALL_PERIODS) -> int:
    """Fill in any missing Rashifal rows for `for_date` (Nepal-local today by
    default), one per sign/period. Never overwrites a row that already exists —
    a row `fetch_and_save_rashifal` already wrote always wins over the
    generator. Returns how many rows were created."""
    for_date = for_date or today_in_nepal()
    existing = set(Rashifal.objects.filter(date=for_date, period__in=periods).values_list('sign', 'period'))

    to_create = []
    for period in periods:
        for sign in Rashifal.Sign.values:
            if (sign, period) in existing:
                continue
            prediction_np, prediction_en = generate_prediction(sign, period, for_date)
            to_create.append(
                Rashifal(
                    sign=sign,
                    period=period,
                    date=for_date,
                    prediction_np=prediction_np,
                    prediction_en=prediction_en,
                    source=Rashifal.Source.GENERATOR,
                ),
            )

    if to_create:
        # Two requests can race to fill the same day; the (sign, period, date)
        # unique constraint makes the loser's rows a no-op instead of an error.
        Rashifal.objects.bulk_create(to_create, ignore_conflicts=True)
    return len(to_create)


def fetch_and_save_rashifal(for_date=None, periods=ALL_PERIODS) -> dict:
    """Run by `python manage.py fetch_rashifal` (see management/commands/).
    For every sign/period: fetch live English text (falling back to the
    generator's English line if both APIs fail), always generate the Nepali
    text, and `update_or_create` the row. Safe to rerun any number of times in
    a day. Returns a {(sign, period): source} map for the command to log."""
    for_date = for_date or today_in_nepal()
    results = {}
    consecutive_failures = 0

    for period in periods:
        for sign in Rashifal.Sign.values:
            generated_np, generated_en = generate_prediction(sign, period, for_date)
            api_looks_down = consecutive_failures >= MAX_CONSECUTIVE_FAILURES
            live = None if api_looks_down else fetch_live_prediction(sign, period)
            if live:
                prediction_en, source = live
                consecutive_failures = 0
            else:
                if not api_looks_down:
                    consecutive_failures += 1
                    logger.warning('rashifal: no live source for %s/%s on %s, using generator', sign, period, for_date)
                    if consecutive_failures == MAX_CONSECUTIVE_FAILURES:
                        logger.warning('rashifal: live API looks down, using the generator for the rest of this run')
                prediction_en, source = generated_en, Rashifal.Source.GENERATOR

            Rashifal.objects.update_or_create(
                sign=sign,
                period=period,
                date=for_date,
                defaults={'prediction_np': generated_np, 'prediction_en': prediction_en, 'source': source},
            )
            results[(sign, period)] = source

    return results


# --- Background refresh, so the live text arrives without a cron job ---------

_refresh_lock = threading.Lock()
_last_refresh_attempt: dict = {}  # {date: time.monotonic() of the last attempt}


def _refresh_worker(for_date):
    try:
        fetch_and_save_rashifal(for_date)
    except Exception:  # a background thread must never die loudly mid-request cycle
        logger.exception('rashifal: background refresh failed for %s', for_date)
    finally:
        connection.close()  # this thread opened its own DB connection


def refresh_in_background(for_date=None) -> bool:
    """Start one live-API refresh for `for_date` (default: today in Nepal) in a
    daemon thread, unless the day's readings already came from a live API or a
    refresh was attempted within the last BACKGROUND_RETRY_SECONDS. Returns
    whether a refresh was started.

    This is what makes the horoscope work with no scheduler configured: the
    first request of a new day is answered instantly from the generator, and
    the live English text replaces it moments later. A scheduled
    `fetch_rashifal` run simply gets there first, making this a no-op.
    Disabled with `RASHIFAL_AUTO_FETCH = False` (settings / env).
    """
    if not getattr(settings, 'RASHIFAL_AUTO_FETCH', True):
        return False
    for_date = for_date or today_in_nepal()

    with _refresh_lock:
        last_attempt = _last_refresh_attempt.get(for_date)
        if last_attempt is not None and time.monotonic() - last_attempt < BACKGROUND_RETRY_SECONDS:
            return False
        if not Rashifal.objects.filter(date=for_date, source=Rashifal.Source.GENERATOR).exists():
            return False
        _last_refresh_attempt.clear()  # only today matters; don't accumulate past days
        _last_refresh_attempt[for_date] = time.monotonic()

    threading.Thread(target=_refresh_worker, args=(for_date,), name='rashifal-refresh', daemon=True).start()
    return True
