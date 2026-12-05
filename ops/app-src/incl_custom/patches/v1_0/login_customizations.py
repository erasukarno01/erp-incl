"""Patch migrate: terapkan kustomisasi halaman login lebih awal saat migrate."""

from incl_custom.login_customizations import apply_all


def execute():
    apply_all()
