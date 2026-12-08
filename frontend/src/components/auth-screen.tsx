"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import {
  ArrowRight,
  LockKeyhole,
  Mail,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Button, Input } from "glisse";
import { apiRequest } from "@/lib/api";
import type { Credentials, User } from "@/lib/types";

type AuthScreenProps = {
  onAuthenticated: (user: User, credentials: Credentials) => Promise<void>;
};

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [registerMode, setRegisterMode] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const launchSound = new Audio("/sounds/launch.mp3");
    launchSound.volume = 0.45;
    void launchSound.play().catch(() => {
      // Вход не должен ломаться, если браузер не смог загрузить или проиграть звук.
    });
    setAuthError("");
    setSubmitting(true);
    try {
      if (registerMode) {
        await apiRequest<User>("/auth/register", undefined, {
          method: "POST",
          body: JSON.stringify({ full_name: fullName.trim(), email: email.trim(), password }),
        });
      }
      const credentials = await apiRequest<Credentials>("/auth/login", undefined, {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const user = await apiRequest<User>("/auth/me", credentials.access_token);
      await onAuthenticated(user, credentials);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Не удалось войти.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-aside">
        <div className="brand brand-on-blue">
          <Image alt="" className="brand-icon brand-icon-image" height={128} src="/logo/mark128.png" width={128} />
          <span>studyflow</span>
        </div>
        <div className="auth-message">
          <span className="eyebrow">ТВОЙ РИТМ УЧЁБЫ</span>
          <h1>Меньше хаоса.<br />Больше ясности.</h1>
          <p>Собери проекты, задачи и учебные материалы в одном спокойном пространстве.</p>
        </div>
        <div className="auth-aside-note"><Sparkles size={16} /> Планируй в своём темпе</div>
      </div>

      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand brand">
            <Image alt="" className="brand-icon brand-icon-image" height={128} src="/logo/mark128.png" width={128} />
            <span>studyflow</span>
          </div>
          <span className="eyebrow eyebrow-blue">РАБОЧЕЕ ПРОСТРАНСТВО</span>
          <h2 id="auth-title">{registerMode ? "Создать аккаунт" : "С возвращением"}</h2>
          <p className="auth-subtitle">
            {registerMode ? "Начни собирать учебные дела в одном месте." : "Войди, чтобы продолжить свою учёбу."}
          </p>

          <form className="auth-form" onSubmit={handleAuth}>
            {registerMode && (
              <label className="field-label">
                Имя
                <Input aria-label="Имя" autoComplete="name" icon={<UserRound />} placeholder="Как к тебе обращаться" required value={fullName} onValueChange={setFullName} />
              </label>
            )}
            <label className="field-label">
              Электронная почта
              <Input aria-label="Электронная почта" autoComplete="email" icon={<Mail />} placeholder="you@example.com" required type="email" value={email} onValueChange={setEmail} />
            </label>
            <label className="field-label">
              Пароль
              <Input aria-label="Пароль" autoComplete={registerMode ? "new-password" : "current-password"} icon={<LockKeyhole />} minLength={registerMode ? 8 : undefined} placeholder={registerMode ? "Не менее 8 символов" : "Введи пароль"} required type="password" value={password} onValueChange={setPassword} />
            </label>
            {authError && <p className="form-error" role="alert">{authError}</p>}
            <Button className="auth-submit" icon={<ArrowRight />} type="submit" variant="filled" size="lg" loading={submitting}>
              {registerMode ? "Создать аккаунт" : "Войти"}
            </Button>
          </form>
          <p className="auth-switch">
            {registerMode ? "Уже есть аккаунт?" : "Впервые здесь?"}{" "}
            <button type="button" onClick={() => { setRegisterMode(!registerMode); setAuthError(""); }}>
              {registerMode ? "Войти" : "Создать аккаунт"}
            </button>
          </p>
        </div>
        <p className="auth-footnote">Твои учебные планы всегда под рукой.</p>
      </section>
    </main>
  );
}
