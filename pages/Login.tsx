
import React, { useState } from 'react';
import { WinWindow, WinInput, WinButton } from '../components/Win9xControls';
import { dbService } from '../services/mockDb';
import { User, Theme, Language } from '../types';
import { t } from '../services/translations';

// Password Recovery: временно отключено
const PASSWORD_RECOVERY_ENABLED = false;

interface LoginProps {
  onLogin: (user: User) => void;
  theme: Theme;
  language: Language;
  setLanguage: (lang: Language) => void;
}

const LoginScreen: React.FC<LoginProps> = ({ onLogin, theme, language, setLanguage }) => {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER' | '2FA' | 'RECOVERY'>('LOGIN');
  const [formData, setFormData] = useState({ username: '', password: '', email: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // 2FA State
  const [tempUser, setTempUser] = useState<User | null>(null);
  const [code, setCode] = useState('');
  const [serverCode, setServerCode] = useState('');

  // Recovery State
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newRecoveryPass, setNewRecoveryPass] = useState('');
  const [recoveryStep, setRecoveryStep] = useState(1);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const user = await dbService.login(formData.username, formData.password);

      if (user.twoFactorEnabled) {
        const sentCode = await dbService.send2FACode(user.email);
        setServerCode(sentCode);
        setTempUser(user);
        setCode('');
        setMode('2FA');

        // Simulate Email Delivery for all users (since no real backend)
        setTimeout(() => {
          alert(`[NetPager Security System]\n\nVerification Code sent to ${user.email}:\n\n${sentCode}`);
        }, 100);
      } else {
        onLogin(user);
      }
    } catch (err: any) {
      if (err.error === 'BANNED') {
        setError(`${t('login.banned', language)} ${err.details}`);
      } else {
        setError(err.error || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (!formData.email.includes('@')) {
      setError("Invalid Email");
      setLoading(false);
      return;
    }

    try {
      const newUser = await dbService.register(
        formData.username,
        formData.password,
        formData.email
      );

      if (newUser) {
        alert(t('login.identity', language) + " OK!");
        setMode('LOGIN');
      }
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handle2FASubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (code === serverCode) {
      if (tempUser) onLogin(tempUser);
    } else {
      setError('Invalid code');
    }
  };

  // Recovery Request (temporarily disabled)
  const handleRecoveryRequest = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!PASSWORD_RECOVERY_ENABLED) return;

    setLoading(true);
    setError('');

    try {
      const msg = await dbService.resetPasswordRequest(recoveryEmail);
      alert(msg);
      setRecoveryStep(2);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  // Recovery Reset (temporarily disabled)
  const handleRecoveryReset = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!PASSWORD_RECOVERY_ENABLED) return;

    setLoading(true);
    setError('');

    try {
      await dbService.confirmPasswordReset(
        recoveryEmail,
        recoveryCode,
        newRecoveryPass
      );

      alert("Password reset successfully. Please login.");
      setMode('LOGIN');
      setRecoveryStep(1);
      setRecoveryEmail('');
      setRecoveryCode('');
      setNewRecoveryPass('');
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]">
      <WinWindow
        title={
          mode === 'LOGIN'
            ? "NetPager 98 - Login"
            : mode === 'REGISTER'
              ? "NetPager 98 - Register"
              : mode === 'RECOVERY'
                ? "Password Recovery"
                : "NetPager 98 - Security"
        }
        width="350px"
        theme={theme}
        disableMobileFullScreen={true}
        resizable={false}
      >
        <div className="p-4 flex flex-col gap-4">
          <div className="flex gap-4 items-start">
            <div className="text-4xl">
              <span className="text-5xl drop-shadow-md">
                {mode === 'RECOVERY' ? '🔑' : '📟'}
              </span>
            </div>

            <div className="text-sm" style={{ color: theme.contentText }}>
              {mode === 'LOGIN' && t('login.welcome', language)}
              {mode === 'REGISTER' && t('login.identity', language)}
              {mode === '2FA' && t('login.2fa', language)}
              {mode === 'RECOVERY' && "Forgot your password? We can reset it via email."}
            </div>
          </div>

          {error && (
            <div className="bg-red-100 text-red-800 p-2 border border-red-500 text-xs font-mono">
              ERROR: {error}
            </div>
          )}

          {mode === '2FA' && (
            <form onSubmit={handle2FASubmit} className="flex flex-col gap-2 mt-2">
              <label className="text-xs font-bold" style={{ color: theme.contentText }}>
                Security Code:
              </label>

              <WinInput
                theme={theme}
                autoFocus
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="####"
              />

              <div className="flex justify-end gap-2 mt-4">
                <WinButton
                  theme={theme}
                  type="button"
                  onClick={() => setMode('LOGIN')}
                >
                  {t('common.cancel', language)}
                </WinButton>

                <WinButton
                  theme={theme}
                  type="submit"
                  disabled={loading}
                  className="font-bold"
                >
                  {t('login.verify', language)}
                </WinButton>
              </div>
            </form>
          )}

          {mode === 'RECOVERY' && PASSWORD_RECOVERY_ENABLED && (
            <form
              onSubmit={recoveryStep === 1 ? handleRecoveryRequest : handleRecoveryReset}
              className="flex flex-col gap-3"
            >
              {recoveryStep === 1 ? (
                <div className="flex flex-col gap-1">
                  <label className="text-xs" style={{ color: theme.contentText }}>
                    Enter your Email:
                  </label>

                  <WinInput
                    theme={theme}
                    type="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    autoFocus
                    required
                  />
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs" style={{ color: theme.contentText }}>
                      Recovery Code (from Email):
                    </label>

                    <WinInput
                      theme={theme}
                      type="text"
                      value={recoveryCode}
                      onChange={(e) => setRecoveryCode(e.target.value)}
                      autoFocus
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs" style={{ color: theme.contentText }}>
                      New Password:
                    </label>

                    <WinInput
                      theme={theme}
                      type="password"
                      value={newRecoveryPass}
                      onChange={(e) => setNewRecoveryPass(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 mt-2">
                <WinButton
                  theme={theme}
                  type="button"
                  onClick={() => {
                    setMode('LOGIN');
                    setRecoveryStep(1);
                  }}
                >
                  {t('common.cancel', language)}
                </WinButton>

                <WinButton
                  theme={theme}
                  type="submit"
                  disabled={loading}
                  className="font-bold"
                >
                  {recoveryStep === 1 ? "Send Code" : "Reset Password"}
                </WinButton>
              </div>
            </form>
          )}

          {(mode === 'LOGIN' || mode === 'REGISTER') && (
            <form
              onSubmit={mode === 'LOGIN' ? handleLoginSubmit : handleRegisterSubmit}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-col gap-1">
                <label className="text-xs" style={{ color: theme.contentText }}>
                  {t('login.username', language)}
                </label>

                <WinInput
                  theme={theme}
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  autoComplete="off"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs" style={{ color: theme.contentText }}>
                  {t('login.password', language)}
                </label>

                <WinInput
                  theme={theme}
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                />

                {mode === 'LOGIN' && PASSWORD_RECOVERY_ENABLED && (
                  <span
                    className="text-[10px] text-blue-800 underline cursor-pointer self-end"
                    onClick={() => setMode('RECOVERY')}
                  >
                    Forgot Password?
                  </span>
                )}
              </div>

              {mode === 'REGISTER' && (
                <div className="flex flex-col gap-1">
                  <label className="text-xs" style={{ color: theme.contentText }}>
                    {t('login.email', language)}
                  </label>

                  <WinInput
                    theme={theme}
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                  />
                </div>
              )}

              <div className="flex justify-between items-center mt-4">
                <div className="flex gap-2 text-xs">
                  <span
                    className="cursor-pointer underline"
                    style={{
                      color: language === 'en'
                        ? theme.windowTitleActive
                        : theme.contentText
                    }}
                    onClick={() => setLanguage('en')}
                  >
                    EN
                  </span>

                  <span className="text-gray-400">|</span>

                  <span
                    className="cursor-pointer underline"
                    style={{
                      color: language === 'ru'
                        ? theme.windowTitleActive
                        : theme.contentText
                    }}
                    onClick={() => setLanguage('ru')}
                  >
                    RU
                  </span>
                </div>

                <WinButton
                  theme={theme}
                  type="button"
                  className="text-xs"
                  onClick={() => setMode(mode === 'LOGIN' ? 'REGISTER' : 'LOGIN')}
                >
                  {mode === 'LOGIN'
                    ? t('login.register', language)
                    : t('login.connect', language)}
                </WinButton>

                <WinButton
                  theme={theme}
                  type="submit"
                  disabled={loading}
                  className="font-bold min-w-[80px]"
                >
                  {loading
                    ? '...'
                    : mode === 'LOGIN'
                      ? t('login.connect', language)
                      : t('login.register', language)}
                </WinButton>
              </div>
            </form>
          )}
        </div>
      </WinWindow>
    </div>
  );
};

export default LoginScreen;
