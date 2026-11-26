from setuptools import setup

with open("requirements.txt") as f:
    install_requires = [
        line.strip()
        for line in f.read().splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]

setup(
    name="custom_erp",
    version="1.0.0",
    description="Modular Manufacturing ERP Frappe Custom App",
    author="ERP Team",
    author_email="admin@erp.local",
    packages=[
        "custom_erp",
        "custom_erp.custom_manufacturing",
        "manufacturing",
    ],
    zip_safe=False,
    include_package_data=True,
    install_requires=install_requires,
)
