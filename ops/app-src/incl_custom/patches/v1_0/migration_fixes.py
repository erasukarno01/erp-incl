"""Patch migrate: perbaikan error insights / flow-server."""

from incl_custom.migration_fixes import fix_all


def execute():
    fix_all()
