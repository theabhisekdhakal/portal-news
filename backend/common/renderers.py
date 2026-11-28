from rest_framework.renderers import JSONRenderer


class EnvelopeJSONRenderer(JSONRenderer):
    """Wraps every JSON response in a consistent {success, data|error} envelope."""

    def render(self, data, accepted_media_type=None, renderer_context=None):
        renderer_context = renderer_context or {}
        response = renderer_context.get('response')
        is_error = response is not None and response.exception

        envelope = {'success': False, 'error': data} if is_error else {'success': True, 'data': data}
        return super().render(envelope, accepted_media_type, renderer_context)
