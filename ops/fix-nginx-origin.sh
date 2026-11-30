#!/bin/sh
sed -i 's|proxy_set_header Origin $proxy_x_forwarded_proto://frontend;|proxy_set_header Origin $proxy_x_forwarded_proto://$host;|' /etc/nginx/conf.d/frappe.conf
nginx -t
nginx -s reload
