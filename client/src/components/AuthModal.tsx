import React, { useState } from 'react';
import { fetchApi, setAuthToken } from '../services/api';
import type { User } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User) => void;
  currentUser: User | null;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  currentUser,
}) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'SUPERADMIN' | 'ADMIN' | 'MANAGER' | 'STAFF'>('STAFF');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegister) {
        const res = await fetchApi<{ token: string; user: User }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ email, password, name, role }),
        });
        setAuthToken(res.token);
        onLoginSuccess(res.user);
        onClose();
      } else {
        const res = await fetchApi<{ token: string; user: User }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onLoginSuccess(res.user);
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Proses otentikasi gagal');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLoginAdmin = async () => {
    setEmail('admin@erp.local');
    setPassword('admin123');
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
        <div className="px-6 py-4 border-b flex justify-between items-center bg-slate-50">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {isRegister ? 'Daftar Pengguna Baru' : 'Login Sistem ERP'}
            </h2>
            {currentUser && (
              <p className="text-[11px] text-slate-500">
                Aktif saat ini: <span className="font-semibold">{currentUser.name}</span>
              </p>
            )}
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 font-bold">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
              {error}
            </div>
          )}

          {isRegister && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
                placeholder="Budi Santoso"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
              placeholder="admin@erp.local"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kata Sandi *</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500"
              placeholder="••••••••"
            />
          </div>

          {isRegister && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Peran (Role) *</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-blue-500 bg-white"
              >
                <option value="STAFF">STAFF (Operator)</option>
                <option value="MANAGER">MANAGER (Kepala Gudang)</option>
                <option value="ADMIN">ADMIN (Administrator)</option>
                <option value="SUPERADMIN">SUPERADMIN (Super User)</option>
              </select>
            </div>
          )}

          {!isRegister && (
            <div className="bg-slate-50 p-2.5 rounded-lg border text-xs text-slate-600 flex justify-between items-center">
              <span>Akun Default: <strong>admin@erp.local</strong></span>
              <button
                type="button"
                onClick={handleQuickLoginAdmin}
                className="text-blue-600 font-semibold hover:underline"
              >
                Isi Otomatis
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition shadow-sm disabled:opacity-50"
          >
            {loading ? 'Memproses...' : isRegister ? 'Daftar' : 'Masuk'}
          </button>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError(null);
              }}
              className="text-xs text-blue-600 hover:underline font-medium"
            >
              {isRegister ? 'Sudah punya akun? Masuk disini' : 'Belum punya akun? Daftarkan pengguna baru'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
