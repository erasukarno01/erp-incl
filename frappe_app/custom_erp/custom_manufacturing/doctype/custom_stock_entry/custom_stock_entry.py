import frappe
from frappe.model.document import Document
from frappe import _

class CustomStockEntry(Document):
    def validate(self):
        if not self.items:
            frappe.throw(_("At least one material item is required in Stock Entry."))

        for item in self.items:
            if item.qty <= 0:
                frappe.throw(_("Quantity must be greater than 0 for item {0}").format(item.item_code))
            
            # Stock availability check for outgoing / production issue entries
            if self.purpose in ["Issue to Production", "Scrap / Afval", "Material Transfer"]:
                current_stock = frappe.db.get_value("Custom Item", item.item_code, "actual_stock") or 0
                if current_stock < item.qty:
                    frappe.throw(_("Insufficient stock for item {0}. Available: {1}, Required: {2}")
                                 .format(item.item_code, current_stock, item.qty))

    def on_submit(self):
        # Update actual stock on submission (Draft -> Submitted)
        for item in self.items:
            item_doc = frappe.get_doc("Custom Item", item.item_code)
            
            if self.purpose in ["Material Receipt (IN)", "Production Output"]:
                item_doc.actual_stock += item.qty
            elif self.purpose in ["Issue to Production", "Scrap / Afval"]:
                item_doc.actual_stock -= item.qty
            elif self.purpose == "Stock Adjustment":
                item_doc.actual_stock = item.qty

            item_doc.save(ignore_permissions=True)

    def on_cancel(self):
        # Reverse actual stock on cancellation (Submitted -> Cancelled)
        for item in self.items:
            item_doc = frappe.get_doc("Custom Item", item.item_code)

            if self.purpose in ["Material Receipt (IN)", "Production Output"]:
                item_doc.actual_stock -= item.qty
            elif self.purpose in ["Issue to Production", "Scrap / Afval"]:
                item_doc.actual_stock += item.qty

            item_doc.save(ignore_permissions=True)
