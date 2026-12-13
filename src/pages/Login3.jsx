import React, { useState, useEffect, useRef, useId, forwardRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { passwordSchema, emailSchema, usuarioSchema } from '../utils/validations';
import pastoralLogo from '../assets/pastoral-logo.webp';

const loginSchema = z.object({
  // Permite e-mail ou o alias definido no usuarioSchema
  usuario: z.union([emailSchema, usuarioSchema]),
  senha: passwordSchema,
});

/* ------------------------------------------------------------------ */
/* Estilos locais: fontes e a única animação da tela (entrada do form) */
/* Se preferir, mova o @import para o index.html.                      */
/* ------------------------------------------------------------------ */
const estilos = `
@import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap');

.omnibit-login { font-family: 'Figtree', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; }
.omnibit-display { font-family: 'Fraunces', Georgia, 'Times New Roman', serif; letter-spacing: -0.01em; }

@keyframes omnibit-entrada {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}
.omnibit-entrada { animation: omnibit-entrada .5s cubic-bezier(.2,.7,.2,1) both; }

@media (prefers-reduced-motion: reduce) {
  .omnibit-entrada { animation: none; }
}
`;

/* ------------------------------ Ícones ------------------------------ */
const Icone = ({ children, className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);

const IconeUsuario = () => (
  <Icone>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0116 0" />
  </Icone>
);
const IconeCadeado = () => (
  <Icone>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 018 0v4" />
  </Icone>
);
const IconeOlho = ({ cortado }) => (
  <Icone>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {cortado && <path d="M4 4l16 16" />}
  </Icone>
);
const IconeInfo = () => (
  <Icone className="w-3.5 h-3.5">
    <path d="M12 10.5v7M12 6.5h.01" strokeWidth="3" />
  </Icone>
);
const IconeCheck = () => (
  <Icone>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icone>
);
const IconeAlerta = ({ className = 'w-4 h-4' }) => (
  <Icone className={className}>
    <path d="M12 3l10 18H2L12 3z" />
    <path d="M12 10v4M12 17.5h.01" />
  </Icone>
);
const IconeEscudo = ({ className = 'w-4 h-4' }) => (
  <Icone className={className}>
    <path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z" />
    <path d="M9 12l2 2 4-4" />
  </Icone>
);

/* ---------------------------------------------------------------------- */
/* Raios decorativos: ecoam o desenho do logo (pessoas irradiando da cruz) */
/* ---------------------------------------------------------------------- */
function Raios({ className, style }) {
  const raios = Array.from({ length: 16 }, (_, i) => {
    const ang = (i * 360) / 16;
    const rad = (ang * Math.PI) / 180;
    const x1 = 300 + Math.cos(rad) * 70;
    const y1 = 300 + Math.sin(rad) * 70;
    const x2 = 300 + Math.cos(rad) * 285;
    const y2 = 300 + Math.sin(rad) * 285;
    return { x1, y1, x2, y2, id: i };
  });

  return (
    <svg viewBox="0 0 600 600" className={className} style={style} fill="none" stroke="currentColor" aria-hidden="true">
      {[70, 130, 190, 250, 290].map((r) => (
        <circle key={r} cx="300" cy="300" r={r} strokeWidth="1" />
      ))}
      {raios.map((l) => (
        <line key={l.id} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} strokeWidth="1" />
      ))}
      {raios.map((l) => (
        <circle key={`p${l.id}`} cx={l.x2} cy={l.y2} r="4" fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

/* ---------------------------------------------------------------------- */
/* Campo de formulário (mantém: rótulo, tooltip, ícone, erro, validação,   */
/* mostrar/ocultar senha e compatibilidade com react-hook-form)            */
/* ---------------------------------------------------------------------- */
const Campo = forwardRef(function Campo(
  { label, tooltip, isOpen, onToggle, icon, error, isValid, type = 'text', onBlur, ...rest },
  ref
) {
  const id = useId();
  const wrapRef = useRef(null);
  const [mostrar, setMostrar] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const ehSenha = type === 'password';

  // Fecha o tooltip ao clicar fora ou apertar Esc
  useEffect(() => {
    if (!isOpen) return undefined;
    const fora = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) onToggle();
    };
    const esc = (e) => {
      if (e.key === 'Escape') onToggle();
    };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [isOpen, onToggle]);

  const verificarCaps = (e) => {
    if (ehSenha && e.getModifierState) setCapsLock(e.getModifierState('CapsLock'));
  };

  const borda = error
    ? 'border-red-500 focus:border-red-500 focus:ring-red-500/15'
    : isValid
      ? 'border-emerald-600/50 focus:border-emerald-600 focus:ring-emerald-600/15'
      : 'border-pastoral-border focus:border-pastoral-primary focus:ring-pastoral-primary/15';

  return (
    <div ref={wrapRef} className="relative">
      <div className="mb-2 flex items-center gap-1.5">
        <label htmlFor={id} className="text-sm font-semibold text-slate-800">
          {label}
        </label>
        {tooltip && (
          <>
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={isOpen}
              aria-controls={`${id}-dica`}
              aria-label={`Ajuda sobre ${label.toLowerCase()}`}
              className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pastoral-primary focus-visible:ring-offset-1 ${
                isOpen
                  ? 'bg-pastoral-primary text-white'
                  : 'bg-pastoral-primary/10 text-pastoral-primary hover:bg-pastoral-primary/20'
              }`}
            >
              <IconeInfo />
            </button>
          </>
        )}
      </div>

      {tooltip && isOpen && (
        <div
          id={`${id}-dica`}
          role="note"
          className="omnibit-entrada mb-2 flex items-start gap-2.5 rounded-xl bg-slate-900 px-3.5 py-3 text-sm leading-relaxed text-white shadow-lg"
        >
          <span className="mt-0.5 shrink-0 text-white/70">
            <IconeInfo />
          </span>
          <span>{tooltip}</span>
        </div>
      )}

      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex w-12 items-center justify-center text-slate-500 peer-focus:text-pastoral-primary">
          {icon}
        </span>

        <input
          id={id}
          ref={ref}
          type={ehSenha && mostrar ? 'text' : type}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? `${id}-erro` : undefined}
          onBlur={(e) => {
            setCapsLock(false);
            onBlur?.(e);
          }}
          onKeyDown={verificarCaps}
          onKeyUp={verificarCaps}
          className={`peer h-12 w-full rounded-xl border bg-white pl-12 pr-12 text-[15px] text-slate-900 placeholder:text-slate-500 outline-none transition focus:ring-4 ${borda}`}
          {...rest}
        />

        {ehSenha ? (
          <button
            type="button"
            onClick={() => setMostrar((v) => !v)}
            aria-label={mostrar ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={mostrar}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 transition-colors hover:text-pastoral-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pastoral-primary"
          >
            <IconeOlho cortado={mostrar} />
          </button>
        ) : (
          isValid &&
          !error && (
            <span className="pointer-events-none absolute inset-y-0 right-0 flex w-12 items-center justify-center text-emerald-600">
              <IconeCheck />
            </span>
          )
        )}
      </div>

      <div aria-live="polite">
        {error && (
          <p id={`${id}-erro`} className="mt-2 flex items-start gap-1.5 text-sm text-red-700">
            <IconeAlerta className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}
        {capsLock && !error && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-amber-700">
            <IconeAlerta className="h-4 w-4 shrink-0" />
            <span>Caps Lock está ativado.</span>
          </p>
        )}
      </div>
    </div>
  );
});

/* ------------------------------ Tela ------------------------------ */
export default function Login() {
  const [carregando, setCarregando] = useState(false);
  const [erroLogin, setErroLogin] = useState('');
  const [activeTooltipId, setActiveTooltipId] = useState(null); // Gerencia o tooltip ativo
  const { login } = useAuth();
  const navigate = useNavigate();

  const toggleTooltip = (id) => {
    setActiveTooltipId((atual) => (atual === id ? null : id));
  };

  const {
    register,
    handleSubmit,
    formState: { errors, touchedFields },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
  });

  const onSubmit = async (data) => {
    setCarregando(true);
    setErroLogin('');

    try {
      const resultado = await login({ email: data.usuario, senha: data.senha });
      if (resultado?.success) {
        navigate('/cargos');
      } else {
        setErroLogin(resultado?.message || 'Usuário ou senha incorretos. Confira os dados e tente de novo.');
      }
    } catch {
      setErroLogin('Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.');
    } finally {
      setCarregando(false);
    }
  };

  const focoLink =
    'rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pastoral-primary focus-visible:ring-offset-2';

  return (
    <div className="omnibit-login min-h-screen bg-pastoral-bg-soft antialiased lg:grid lg:h-screen lg:grid-cols-[1.05fr_1fr] lg:overflow-hidden">
      <style>{estilos}</style>

      {/* ------------------------- Painel da marca ------------------------- */}
      <aside className="relative isolate flex items-center overflow-hidden bg-pastoral-primary px-6 py-5 text-pastoral-bg-soft lg:h-screen lg:flex-col lg:items-start lg:justify-between lg:px-16 lg:py-14">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-white/10 via-transparent to-black/40" />
        <Raios className="pointer-events-none absolute -z-10 hidden w-[760px] max-w-none -translate-x-1/2 -translate-y-1/2 text-white opacity-[0.14] lg:block lg:left-[72%] lg:top-[46%]"
          style={{
            WebkitMaskImage: 'linear-gradient(to right, transparent 25%, black 65%)',
            maskImage: 'linear-gradient(to right, transparent 25%, black 65%)',
          }}
        />

        <div className="flex items-center gap-3">
          <img src={pastoralLogo} alt="" className="h-10 w-10 object-contain drop-shadow-md lg:h-14 lg:w-14" />
          <span className="omnibit-display text-xl font-semibold lg:text-2xl">OmniBit</span>
        </div>

        <div className="hidden max-w-md lg:block">
          <p className="omnibit-display text-5xl font-medium leading-[1.08]">Bem-vindo de volta.</p>
          <p className="mt-5 text-lg leading-relaxed text-pastoral-bg-soft/80">
            Entre com a sua conta para continuar de onde parou.
          </p>
        </div>

        <p className="hidden items-center gap-2 text-sm text-pastoral-bg-soft/75 lg:flex">
          <IconeEscudo />
          Conexão segura
        </p>
      </aside>

      {/* ------------------------- Painel do formulário ------------------------- */}
      <main className="flex flex-col items-center px-6 py-10 sm:px-12 lg:h-screen lg:overflow-y-auto">
        <div className="my-auto flex w-full flex-col items-center">
        <div className="omnibit-entrada w-full max-w-[26rem]">
          <header className="mb-8">
            <h1 className="omnibit-display text-3xl font-semibold text-slate-900">Entrar na sua conta</h1>
            <p className="mt-2 text-[15px] text-slate-600">Use seu e-mail ou nome de usuário e a sua senha.</p>
          </header>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <Campo
              label="Usuário ou e-mail"
              tooltip="Digite o e-mail ou o nome de usuário cadastrado no aplicativo."
              isOpen={activeTooltipId === 'usuario'}
              onToggle={() => toggleTooltip('usuario')}
              type="text"
              placeholder="E-mail ou usuário"
              autoComplete="username"
              {...register('usuario')}
              error={errors.usuario?.message}
              isValid={!errors.usuario && touchedFields.usuario}
              icon={<IconeUsuario />}
            />

            <div>
              <Campo
                label="Senha de acesso"
                tooltip="A senha deve ter no mínimo 8 caracteres, incluindo letras maiúsculas, minúsculas, números e símbolos."
                isOpen={activeTooltipId === 'senha'}
                onToggle={() => toggleTooltip('senha')}
                type="password"
                placeholder="Digite a sua senha"
                autoComplete="current-password"
                {...register('senha')}
                error={errors.senha?.message}
                isValid={!errors.senha && touchedFields.senha}
                icon={<IconeCadeado />}
              />
              <div className="mt-2 flex justify-end">
                <a href="#recuperar" className={`text-sm font-semibold text-pastoral-primary underline-offset-4 hover:underline ${focoLink}`}>
                  Esqueceu a senha?
                </a>
              </div>
            </div>

            {erroLogin && (
              <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                <IconeAlerta className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{erroLogin}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={carregando}
              className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-pastoral-primary text-[15px] font-semibold text-white shadow-lg shadow-pastoral-primary/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pastoral-primary/30 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {carregando ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
                  Entrando…
                </>
              ) : (
                'Entrar'
              )}
            </button>
          </form>

          <div className="my-7 flex items-center gap-4" role="separator" aria-label="ou">
            <div className="h-px flex-1 bg-pastoral-border" />
            <span className="text-sm text-slate-600">ou</span>
            <div className="h-px flex-1 bg-pastoral-border" />
          </div>

          <div className="space-y-4 text-center">
            <button
              type="button"
              onClick={() => navigate('/cadastro-conta')}
              className="h-12 w-full rounded-xl border-2 border-pastoral-primary text-[15px] font-semibold text-pastoral-primary transition hover:bg-pastoral-primary hover:text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pastoral-primary/30"
            >
              Criar conta
            </button>
            <a href="#reenviar-email" className={`inline-block text-sm font-semibold text-pastoral-primary underline-offset-4 hover:underline ${focoLink}`}>
              Reenviar e-mail de confirmação
            </a>
          </div>

          <p className="mt-8 flex items-center justify-center gap-2 text-sm text-slate-600 lg:hidden">
            <IconeEscudo />
            Conexão segura
          </p>
        </div>

        {/* ------------------- Configurações de rede (desenvolvimento) -------------------
            Para esconder em produção, envolva o <details> com {import.meta.env.DEV && (...)} */}
        <details className="group mt-10 w-full max-w-[26rem] rounded-xl border border-dashed border-slate-300 bg-white/60 text-sm text-slate-700">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pastoral-primary">
            <span>Configurações de rede (desenvolvimento)</span>
            <svg className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </summary>

          <div className="space-y-3 border-t border-dashed border-slate-300 p-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ngrok-dados" className="text-xs font-semibold">Servidor de dados</label>
              <input
                id="ngrok-dados"
                className="h-10 rounded-lg border border-pastoral-border bg-white px-3 text-sm outline-none focus:border-pastoral-primary focus:ring-4 focus:ring-pastoral-primary/15"
                defaultValue={localStorage.getItem('NGROK_ID_NXD') || ''}
                onChange={(e) => localStorage.setItem('NGROK_ID_NXD', e.target.value.trim())}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ngrok-auth" className="text-xs font-semibold">Servidor de autenticação</label>
              <input
                id="ngrok-auth"
                className="h-10 rounded-lg border border-pastoral-border bg-white px-3 text-sm outline-none focus:border-pastoral-primary focus:ring-4 focus:ring-pastoral-primary/15"
                defaultValue={localStorage.getItem('NGROK_ID_AUCT') || ''}
                onChange={(e) => localStorage.setItem('NGROK_ID_AUCT', e.target.value.trim())}
              />
            </div>
          </div>
        </details>
        </div>
      </main>
    </div>
  );
}