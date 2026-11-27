with open('apps/frappe/frappe/templates/includes/login/login.js', 'r', encoding='utf-8') as f:
    c = f.read()

target1 = """login.route = function () {
\tvar route = window.location.hash.slice(1);
\tif (!route) route = "login";
\troute = route.replaceAll("-", "_");
\tlogin[route]();
}

login.reset_sections = function (hide) {
\tif (hide || hide === undefined) {"""

repl1 = """login.route = function () {
\tif (typeof $ === "undefined") {
\t\tif (window.frappe && frappe.ready) {
\t\t\tfrappe.ready(function () {
\t\t\t\tlogin.route();
\t\t\t});
\t\t} else {
\t\t\twindow.addEventListener("DOMContentLoaded", function () {
\t\t\t\tlogin.route();
\t\t\t});
\t\t}
\t\treturn;
\t}
\tvar route = window.location.hash.slice(1);
\tif (!route) route = "login";
\troute = route.replaceAll("-", "_");
\tif (typeof login[route] === "function") {
\t\tlogin[route]();
\t}
}

login.reset_sections = function (hide) {
\tif (typeof $ === "undefined") {
\t\treturn;
\t}
\tif (hide || hide === undefined) {"""

target2 = """frappe.ready(function () {

\tlogin.bind_events();
\tif (window.show_footer_on_login) {"""

repl2 = """frappe.ready(function () {

\tlogin.bind_events();
\tlogin.route();
\tif (window.show_footer_on_login) {"""

target3 = """login.route();"""

repl3 = """if (typeof $ !== "undefined") {
\tlogin.route();
}"""

print('Target 1 in c:', target1 in c)
print('Target 2 in c:', target2 in c)
print('Target 3 in c:', target3 in c)

if target1 in c and target2 in c and target3 in c:
    c = c.replace(target1, repl1, 1)
    c = c.replace(target2, repl2, 1)
    idx = c.rfind(target3)
    c = c[:idx] + repl3 + c[idx+len(target3):]
    with open('apps/frappe/frappe/templates/includes/login/login.js', 'w', encoding='utf-8') as f:
        f.write(c)
    print('SUCCESSFULLY PATCHED login.js')
else:
    print('MATCH FAILED!')
