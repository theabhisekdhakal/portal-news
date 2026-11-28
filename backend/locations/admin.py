from django.contrib import admin

from .models import District, Municipality, Province, Ward


@admin.register(Province)
class ProvinceAdmin(admin.ModelAdmin):
    list_display = ['name', 'name_np', 'code']
    search_fields = ['name', 'name_np', 'code']


@admin.register(District)
class DistrictAdmin(admin.ModelAdmin):
    list_display = ['name', 'name_np', 'code', 'province']
    list_filter = ['province']
    search_fields = ['name', 'name_np', 'code']


@admin.register(Municipality)
class MunicipalityAdmin(admin.ModelAdmin):
    list_display = ['name', 'name_np', 'code', 'district', 'type', 'total_wards']
    list_filter = ['type', 'district__province', 'district']
    list_editable = ['type', 'total_wards']
    search_fields = ['name', 'name_np', 'code']


@admin.register(Ward)
class WardAdmin(admin.ModelAdmin):
    list_display = ['municipality', 'ward_number']
    list_filter = ['municipality__district']
