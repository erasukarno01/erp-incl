import frappe
from frappe.model.document import Document

class CustomWarehouse(Document):
    def validate(self):
        if self.warehouse_code:
            self.warehouse_code = self.warehouse_code.upper().strip()
