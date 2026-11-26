from setuptools import setup, find_packages

with open("requirements.txt") as f:
    install_requires = f.read().strip().split("\n")

setup(
    name="custom_erp",
    version="1.0.0",
    description="Modular Manufacturing ERP Frappe Custom App",
    author="ERP Team",
    author_email="admin@erp.local",
    packages=find_packages(),
    zip_safe=False,
    include_package_data=True,
    install_requires=install_requires,
)
