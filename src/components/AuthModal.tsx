import React, { useEffect, useCallback, useState, FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Wallet, Mail, Lock } from 'lucide-react';
import { Button } from './ui/Button';
import { useAuthStore } from '@/store/authStore';
import { AnimatedLogo } from './AnimatedLogo';
import { useNavigate } from 'react-router-dom';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const {
    connectWallet,
    login,
    loading,
    error,
    clearError,
    token,
  } = useAuthStore();

  const navigate = useNavigate();
  const [email, setEmail] = useState('demo@rwahub.com');
  const [password, setPassword] = useState('password');

  const goToDashboard = useCallback(() => {
    onClose();
    useAuthStore.getState().closeAuthModal();
    navigate('/dashboard', { replace: true });
  }, [navigate, onClose]);

  // Only a backend-issued JWT completes sign-in.
  // A connected wallet by itself is not backend authentication.
  useEffect(() => {
    if (isOpen && token) {
      goToDashboard();
    }
  }, [isOpen, token, goToDashboard]);

  const handleEscapeKey = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    },
    [onClose]
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleEscapeKey);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscapeKey);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, handleEscapeKey]);

  const handleEmailSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearError();

    await login(email.trim(), password);

    // The store's login action records the token only after a successful
    // response from POST /api/auth/login.
    if (useAuthStore.getState().token) {
      goToDashboard();
    }
  };

  const handleWeb3Connect = async () => {
    clearError();
    // Wallet connection is intentionally separate from backend sign-in.
    // It must not navigate to protected API pages without a JWT.
    await connectWallet();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50"
          aria-labelledby="modal-title"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />

          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4 text-center">
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.95 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="relative w-full max-w-[456px] transform overflow-hidden rounded-2xl bg-white text-left align-middle shadow-xl"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="p-6">
                  <button
                    onClick={onClose}
                    className="absolute top-4 right-4 p-2 text-neutral-400 hover:text-neutral-600 transition-colors rounded-full hover:bg-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    aria-label="Close modal"
                  >
                    <X size={20} />
                  </button>

                  <div className="flex flex-col items-center space-y-4">
                    <div className="w-[180px]" aria-hidden="true">
                      <AnimatedLogo />
                    </div>

                    <h2
                      id="modal-title"
                      className="text-[28px] font-bold text-blue-700"
                    >
                      Sign In
                    </h2>

                    <p className="text-base text-neutral-600">
                      Sign in with your account to access RWAHub
                    </p>
                  </div>

                  <div className="mt-8 space-y-5">
                    <form onSubmit={handleEmailSignIn} className="space-y-4">
                      <div>
                        <label
                          htmlFor="auth-email"
                          className="mb-1.5 block text-sm font-medium text-neutral-700"
                        >
                          Email address
                        </label>
                        <div className="relative">
                          <Mail
                            size={17}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                            aria-hidden="true"
                          />
                          <input
                            id="auth-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            onFocus={clearError}
                            placeholder="you@example.com"
                            className="w-full rounded-lg border border-neutral-300 py-3 pl-10 pr-3 text-sm text-neutral-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="auth-password"
                          className="mb-1.5 block text-sm font-medium text-neutral-700"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <Lock
                            size={17}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                            aria-hidden="true"
                          />
                          <input
                            id="auth-password"
                            type="password"
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            onFocus={clearError}
                            placeholder="Enter your password"
                            className="w-full rounded-lg border border-neutral-300 py-3 pl-10 pr-3 text-sm text-neutral-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />
                        </div>
                      </div>

                      <Button
                        fullWidth
                        type="submit"
                        disabled={loading}
                        className="bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:from-blue-600 hover:to-blue-700"
                      >
                        {loading ? 'Signing in...' : 'Sign In'}
                      </Button>
                    </form>

                    <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
                      <p className="font-medium">Assessment demo account</p>
                      <p className="mt-1">Email: demo@rwahub.com</p>
                      <p>Password: password</p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-neutral-200" />
                      <span className="text-xs uppercase tracking-wide text-neutral-400">
                        Or
                      </span>
                      <div className="h-px flex-1 bg-neutral-200" />
                    </div>

                    <Button
                      fullWidth
                      disabled={loading}
                      icon={<Wallet size={16} />}
                      iconPosition="left"
                      onClick={handleWeb3Connect}
                      className="border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                    >
                      {loading ? 'Connecting...' : 'Connect Wallet'}
                    </Button>

                    {error && (
                      <div
                        className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
                        role="alert"
                      >
                        <span>{error}</span>
                        <button
                          type="button"
                          onClick={clearError}
                          className="ml-3 font-medium text-red-700 hover:text-red-900"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
};
