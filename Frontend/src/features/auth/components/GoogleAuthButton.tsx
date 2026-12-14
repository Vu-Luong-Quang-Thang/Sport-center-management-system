import { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { getGoogleClientId } from '@/lib/env';

const GSI_SCRIPT_ID = 'google-gsi-client';
const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdConfiguration {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
}

interface GoogleButtonConfiguration {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  logo_alignment?: 'left' | 'center';
  width?: number;
  locale?: string;
}

interface GoogleAccountsId {
  initialize: (config: GoogleIdConfiguration) => void;
  renderButton: (parent: HTMLElement, options: GoogleButtonConfiguration) => void;
}

interface GoogleWindow extends Window {
  google?: {
    accounts?: {
      id?: GoogleAccountsId;
    };
  };
}

export interface GoogleAuthButtonProps {
  mode: 'login' | 'register';
  disabled?: boolean;
  onCredential: (credential: string) => Promise<void> | void;
  onError?: (message: string) => void;
}

function readCurrentTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function loadGoogleIdentityScript(): Promise<GoogleAccountsId> {
  const gWindow = window as GoogleWindow;
  if (gWindow.google?.accounts?.id) {
    return Promise.resolve(gWindow.google.accounts.id);
  }

  return new Promise((resolve, reject) => {
    const handleReady = () => {
      const api = (window as GoogleWindow).google?.accounts?.id;
      if (api) {
        resolve(api);
      } else {
        reject(new Error('Google Identity Services chưa sẵn sàng.'));
      }
    };

    const existing = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', handleReady, { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Không tải được Google Identity Services.')),
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.id = GSI_SCRIPT_ID;
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', handleReady, { once: true });
    script.addEventListener(
      'error',
      () => reject(new Error('Không tải được Google Identity Services.')),
      { once: true },
    );
    document.head.appendChild(script);
  });
}

function GoogleLogoSvg() {
  return (
    <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.37-2.29v-3.1H1.26A12 12 0 0 0 0 12c0 1.94.46 3.77 1.26 5.39l4.01-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.26 6.61l4.01 3.1C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function GoogleAuthButton({
  mode,
  disabled = false,
  onCredential,
  onError,
}: GoogleAuthButtonProps) {
  const clientId = getGoogleClientId();
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [theme, setTheme] = useState<'light' | 'dark'>(readCurrentTheme);
  const [showConfigNotice, setShowConfigNotice] = useState(false);
  const [gsiStatus, setGsiStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    clientId ? 'loading' : 'idle',
  );

  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setTheme(readCurrentTheme());
    });
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!clientId) {
      setGsiStatus('idle');
      return;
    }

    let cancelled = false;
    setGsiStatus('loading');

    loadGoogleIdentityScript()
      .then((googleId) => {
        if (cancelled) return;
        const container = buttonContainerRef.current;
        if (!container) return;

        googleId.initialize({
          client_id: clientId,
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: (response) => {
            if (!response.credential) {
              onErrorRef.current?.('Google không trả về mã xác thực hợp lệ. Vui lòng thử lại.');
              return;
            }
            void onCredentialRef.current(response.credential);
          },
        });

        container.innerHTML = '';
        const measuredWidth = Math.round(container.getBoundingClientRect().width || 360);
        const buttonWidth = Math.min(Math.max(measuredWidth, 240), 400);

        googleId.renderButton(container, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: mode === 'register' ? 'signup_with' : 'signin_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width: buttonWidth,
          locale: 'vi',
        });

        setGsiStatus('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setGsiStatus('error');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, mode, theme]);

  const fallbackLabel =
    mode === 'register' ? 'Đăng ký nhanh bằng Google' : 'Đăng nhập bằng Google';

  if (!clientId) {
    return (
      <div className="space-y-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setShowConfigNotice((prev) => !prev)}
          className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border-strong)] bg-[var(--scms-surface)] px-4 text-sm font-semibold text-[var(--scms-text)] transition-colors hover:border-[var(--scms-accent-border)] hover:bg-[var(--scms-surface-alt)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--scms-accent-hover)] disabled:cursor-not-allowed disabled:opacity-55"
        >
          <GoogleLogoSvg />
          <span>{fallbackLabel}</span>
        </button>

        {showConfigNotice ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[var(--scms-radius-btn)] border border-[var(--scms-info-border)] bg-[var(--scms-info-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--scms-info-text)]"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              Đăng nhập bằng Google hiện chưa được kích hoạt trên hệ thống.
              {import.meta.env.DEV ? (
                <>
                  {' '}
                  (DEV: khai báo biến{' '}
                  <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">
                    VITE_GOOGLE_CLIENT_ID
                  </code>{' '}
                  trong <code className="font-mono text-[11px]">Frontend/.env</code> để kích hoạt.)
                </>
              ) : null}
            </p>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        className={`relative flex min-h-[44px] w-full items-center justify-center ${
          disabled ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        <div ref={buttonContainerRef} className="flex w-full justify-center" />
        {gsiStatus === 'loading' ? (
          <div className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-[var(--scms-radius-btn)] border border-[var(--scms-border)] bg-[var(--scms-surface-alt)] px-4 text-xs font-semibold text-[var(--scms-text-muted)]">
            <GoogleLogoSvg />
            <span>Đang tải nút Google...</span>
          </div>
        ) : null}
      </div>

      {gsiStatus === 'error' ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[var(--scms-radius-btn)] border border-[var(--scms-warn-border)] bg-[var(--scms-warn-bg)] px-3 py-2 text-xs text-[var(--scms-warn-text)]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Không thể kết nối Google Identity Services. Vui lòng kiểm tra kết nối mạng hoặc sử dụng
            email &amp; mật khẩu.
          </span>
        </div>
      ) : null}
    </div>
  );
}
