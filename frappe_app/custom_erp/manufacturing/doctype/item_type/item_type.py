import frappe
from frappe.model.document import Document

class ItemType(Document):
    def validate(self):
        if self.code:
            self.code = self.code.upper().strip()
