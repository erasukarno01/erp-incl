// Two roles: admin (full access) and operator (PU Rack only).
const canMaster = () => userObj && userObj.role === 'admin';
const MASTER_TABS = ['products', 'wo', 'users'];
