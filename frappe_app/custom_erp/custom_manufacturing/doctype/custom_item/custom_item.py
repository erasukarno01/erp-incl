import frappe
from frappe.model.document import Document

class CustomItem(Document):
    def validate(self):
        if self.item_code:
            self.item_code = self.item_code.upper().strip()
