import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { login as loginApi } from '../../services/authService';
import { Lock, Mail, Eye, EyeOff } from 'lucide-react';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login: setAuth, isAuthenticated } = useAuthStore();

  if (isAuthenticated) return <Navigate to="/home" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = (await loginApi(email, password)) as any;
      if (response.success) {
        setAuth(response.data.token, response.data.admin);
        // Client spec: first view after login is the brand screen, not the
        // dashboard. Menu opens from the hamburger.
        navigate('/home');
      } else {
        setError(response.message || 'Login failed');
      }
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 w-16 h-16 rounded-2xl overflow-hidden shadow-lg shadow-gold/20 flex items-center justify-center">
            <img src="/assets/logo.webp" alt="Shri Ji Bazaar" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl font-bold text-gold-bright">Admin Panel</h1>
          <p className="text-text-muted mt-1">Shri Ji Bazaar</p>
        </div>
        <form onSubmit={handleSubmit} className="bg-card border border-border rounded-2xl p-4 sm:p-6 space-y-5">
          {error && <div className="bg-error/10 border border-error/30 text-error text-sm px-4 py-2.5 rounded-lg">{error}</div>}
          <div>
            <label className="block text-sm text-text-secondary mb-1.5">Email</label>
            <div className="relative">
              <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@shrijibazaar.com" className="pl-9" required />
            </div>
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-1.5">Password</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <Input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" className="pl-9 pr-9" required />
              <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center justify-center text-text-muted hover:text-text-secondary" tabIndex={-1}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={loading}>{loading ? 'Signing in...' : 'Sign In'}</Button>
        </form>
      </div>
    </div>
  );
};

export default Login;
