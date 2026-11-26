import frappe
from frappe.model.document import Document

class Item(Document):
    def validate(self):
        if self.item_code:
            self.item_code = self.item_code.upper().strip()
