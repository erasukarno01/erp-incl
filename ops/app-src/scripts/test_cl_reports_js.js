/* Uji logika cl_reports.js v2 tanpa browser (Node).
   Simulasikan window.addEventListener lalu naikkan eventError dan eventRejection
   seperti yang dilakukan Chrome, lalu periksa apakah preventDefault dipanggil. */
const fs = require("fs");
const path = process.argv[2] || "/home/frappe/frappe-bench/apps/incl_custom/incl_custom/public/js/cl_reports.js";

const listeners = {};
global.window = {
	addEventListener(type, fn) {
		(listeners[type] = listeners[type] || []).push(fn);
	},
};

const source = fs.readFileSync(path, "utf8");
new Function("window", source)(global.window);

function fire(type, event) {
	let prevented = false;
	const e = Object.assign(
		{
			preventDefault() {
				prevented = true;
			},
		},
		event
	);
	(listeners[type] || []).forEach((fn) => fn(e));
	return prevented;
}

const cases = [
	["error: lemparan string dari get_filter_values", "error", { error: "Filter missing" }, true],
	["error: pesan Uncaught + filename query_report.js", "error", { message: "Uncaught Filter missing", filename: "/assets/frappe/js/frappe/views/reports/query_report.js" }, true],
	["error: pesan lain di query_report.js", "error", { message: "Uncaught TypeError", filename: "/assets/frappe/js/frappe/views/reports/query_report.js" }, false],
	["error: error lain (Recharts)", "error", { error: new Error("boom"), filename: "/assets/frappe/js/frappe/charts.js" }, false],
	["error: string lain", "error", { error: "Something else" }, false],
	["unhandledrejection: reason marker", "unhandledrejection", { reason: "Filter missing" }, true],
	["unhandledrejection: reason lain", "unhandledrejection", { reason: new Error("x") }, false],
];

let failed = 0;
for (const [name, type, event, expected] of cases) {
	const got = fire(type, event);
	const ok = got === expected;
	if (!ok) failed++;
	console.log(`${ok ? "OK  " : "GAGAL"} ${name} -> preventDefault=${got} (harapan ${expected})`);
}
console.log(failed === 0 ? "SEMUA LOLOS" : `${failed} KASUS GAGAL`);
process.exit(failed === 0 ? 0 : 1);
