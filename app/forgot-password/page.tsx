
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    Eye,
    EyeOff,
    ArrowLeft,
    ShieldCheck,
    LockKeyhole,
    Mail,
    Check,
} from "lucide-react";

type AccountType = "admin" | "staff";
type Step = "details" | "otp" | "password" | "success";

const YELLOW = "#FFC93C";
const BG = "#14161A";
const CREAM = "#F4F1EA";

function LiquidOtpInput({
    value,
    onChange,
    disabled,
}: {
    value: string;
    onChange: (value: string) => void;
    disabled: boolean;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const slotsRef = useRef<(HTMLDivElement | null)[]>([]);

    useEffect(() => {
        const container = containerRef.current;
        const canvas = canvasRef.current;

        if (!container || !canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let animationFrame = 0;

        const draw = () => {
            const rect = container.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            canvas.width = rect.width * dpr;
            canvas.height = rect.height * dpr;
            canvas.style.width = `${rect.width}px`;
            canvas.style.height = `${rect.height}px`;

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const points = slotsRef.current
                .slice(0, value.length)
                .map((slot) => {
                    if (!slot) return null;

                    const bounds = slot.getBoundingClientRect();

                    return {
                        x: bounds.left + bounds.width / 2 - rect.left,
                        y: bounds.top + bounds.height / 2 - rect.top,
                    };
                })
                .filter(
                    (point): point is { x: number; y: number } =>
                        point !== null,
                );

            if (points.length < 2) {
                ctx.clearRect(0, 0, rect.width, rect.height);
                return;
            }

            ctx.clearRect(0, 0, rect.width, rect.height);

            ctx.beginPath();
            ctx.moveTo(points[0].x, points[0].y);

            for (let i = 1; i < points.length; i++) {
                const previous = points[i - 1];
                const current = points[i];

                ctx.quadraticCurveTo(
                    (previous.x + current.x) / 2,
                    (previous.y + current.y) / 2,
                    current.x,
                    current.y,
                );
            }

            ctx.lineWidth = 3;
            ctx.lineCap = "round";
            ctx.strokeStyle = "rgba(255,201,60,0.72)";
            ctx.shadowColor = YELLOW;
            ctx.shadowBlur = 18;
            ctx.stroke();

            ctx.shadowBlur = 0;
            ctx.lineWidth = 1;
            ctx.strokeStyle = "rgba(255,241,190,0.9)";
            ctx.stroke();

            points.forEach((point) => {
                ctx.beginPath();
                ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
                ctx.fillStyle = YELLOW;
                ctx.shadowColor = YELLOW;
                ctx.shadowBlur = 14;
                ctx.fill();
                ctx.shadowBlur = 0;
            });
        };

        draw();

        const resizeObserver = new ResizeObserver(draw);
        resizeObserver.observe(container);

        window.addEventListener("resize", draw);

        let startTime = 0;

        const animate = (timestamp: number) => {
            if (!startTime) startTime = timestamp;

            const elapsed = timestamp - startTime;

            draw();

            if (elapsed < 420) {
                animationFrame = requestAnimationFrame(animate);
            }
        };

        animationFrame = requestAnimationFrame(animate);

        return () => {
            cancelAnimationFrame(animationFrame);
            resizeObserver.disconnect();
            window.removeEventListener("resize", draw);
        };
    }, [value]);

    return (
        <div
            ref={containerRef}
            onClick={() => inputRef.current?.focus()}
            className="relative mx-auto w-full max-w-[390px] cursor-text"
        >
            <canvas
                ref={canvasRef}
                className="pointer-events-none absolute inset-0 z-[5]"
            />

            <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label="Enter six digit verification code"
                maxLength={6}
                value={value}
                disabled={disabled}
                onChange={(event) =>
                    onChange(
                        event.target.value.replace(/\D/g, "").slice(0, 6),
                    )
                }
                className="absolute inset-0 z-20 h-full w-full cursor-text opacity-0"
            />

            <div className="relative z-10 grid grid-cols-6 gap-2 sm:gap-3">
                {Array.from({ length: 6 }).map((_, index) => {
                    const digit = value[index] || "";
                    const active =
                        index === value.length && value.length < 6;

                    return (
                        <div
                            key={index}
                            ref={(element) => {
                                slotsRef.current[index] = element;
                            }}
                            className={`relative flex aspect-[0.78] items-center justify-center overflow-hidden rounded-xl border backdrop-blur-xl transition-all duration-300 sm:rounded-2xl ${
                                active
                                    ? "border-[#FFC93C]/80 shadow-[0_0_22px_rgba(255,201,60,0.13)]"
                                    : digit
                                      ? "border-[#FFC93C]/35"
                                      : "border-white/15"
                            }`}
                            style={{
                                background: digit
                                    ? "linear-gradient(145deg,rgba(255,201,60,0.14),rgba(255,255,255,0.035))"
                                    : "linear-gradient(145deg,rgba(255,255,255,0.09),rgba(255,255,255,0.025))",
                                boxShadow: active
                                    ? "inset 0 1px 1px rgba(255,255,255,.18), 0 0 22px rgba(255,201,60,.12)"
                                    : "inset 0 1px 1px rgba(255,255,255,.12), 0 8px 20px rgba(0,0,0,.14)",
                            }}
                        >
                            <span
                                className={`text-2xl font-medium transition-all duration-300 sm:text-3xl ${
                                    digit
                                        ? "scale-100 opacity-100"
                                        : "scale-75 opacity-0"
                                }`}
                                style={{ color: CREAM }}
                            >
                                {digit}
                            </span>

                            {active && (
                                <span className="absolute bottom-2 h-1 w-4 rounded-full bg-[#FFC93C] shadow-[0_0_10px_#FFC93C]" />
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function PasswordField({
    label,
    value,
    onChange,
    placeholder,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
}) {
    const [visible, setVisible] = useState(false);

    return (
        <div>
            <label className="mb-2 block text-sm font-medium text-[#F4F1EA]/85">
                {label}
            </label>

            <div className="relative">
                <LockKeyhole
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#F4F1EA]/35"
                />

                <input
                    type={visible ? "text" : "password"}
                    autoComplete="new-password"
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    placeholder={placeholder}
                    className="h-[52px] w-full rounded-xl border border-white/10 bg-[#14161A]/80 pl-11 pr-12 text-sm text-[#F4F1EA] outline-none transition placeholder:text-[#F4F1EA]/30 focus:border-[#FFC93C]/70 focus:ring-2 focus:ring-[#FFC93C]/10"
                />

                <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    aria-label={visible ? "Hide password" : "Show password"}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#F4F1EA]/50 transition hover:text-[#FFC93C]"
                >
                    {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
            </div>
        </div>
    );
}

export default function ForgotPasswordPage() {
    const router = useRouter();

    const [accountType, setAccountType] = useState<AccountType>("admin");
    const [username, setUsername] = useState("");
    const [otp, setOtp] = useState("");
    const [resetToken, setResetToken] = useState("");
    const [maskedEmail, setMaskedEmail] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [step, setStep] = useState<Step>("details");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // Fetch Picknnovate logo from the database.
    const [logoUrl, setLogoUrl] = useState<string | null>(null);

    useEffect(() => {
        async function loadLogo() {
            try {
                const response = await fetch("/api/public-logo", {
                    cache: "no-store",
                });

                const data = await response.json();

                if (response.ok && data.success && data.logoUrl) {
                    setLogoUrl(data.logoUrl);
                }
            } catch (error) {
                console.error("Failed to load Picknnovate logo:", error);
            }
        }

        void loadLogo();
    }, []);

    async function sendOtp() {
        setError("");
        setMessage("");

        if (!username.trim()) {
            setError(
                accountType === "admin"
                    ? "Please enter your Admin username."
                    : "Please enter your Employee ID.",
            );
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("/api/forgot-password/send-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    accountType,
                    username: username.trim(),
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to send OTP.");
            }

            setMaskedEmail(data.maskedEmail || "");
            setStep("otp");
            setMessage(data.message || "OTP sent successfully.");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        } finally {
            setLoading(false);
        }
    }

    async function verifyOtp() {
        setError("");
        setMessage("");

        if (!/^\d{6}$/.test(otp)) {
            setError("Please enter a valid 6-digit OTP.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch("/api/forgot-password/verify-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    accountType,
                    username: username.trim(),
                    otp,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "OTP verification failed.");
            }

            setResetToken(data.resetToken);
            setStep("password");
            setMessage("OTP verified successfully.");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        } finally {
            setLoading(false);
        }
    }

    async function resetPassword() {
        setError("");
        setMessage("");

        if (
            newPassword.length < 8 ||
            !/[A-Z]/.test(newPassword) ||
            !/[^A-Za-z0-9]/.test(newPassword)
        ) {
            setError(
                "Password must contain at least 8 characters, one uppercase letter, and one special character.",
            );
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(
                "/api/forgot-password/reset-password",
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        accountType,
                        username: username.trim(),
                        resetToken,
                        newPassword,
                    }),
                },
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Password reset failed.");
            }

            setStep("success");
            setMessage(data.message || "Password reset successfully.");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Something went wrong.",
            );
        } finally {
            setLoading(false);
        }
    }

    const stepIndex =
        step === "details"
            ? 0
            : step === "otp"
              ? 1
              : step === "password"
                ? 2
                : 3;

    const titles: Record<Exclude<Step, "success">, string> = {
        details: "Forgot Password?",
        otp: "Verify your email",
        password: "Create new password",
    };

    const descriptions: Record<Exclude<Step, "success">, string> = {
        details:
            "Enter your account details to receive a secure verification code.",
        otp: "Enter the six-digit code sent to your registered email address.",
        password:
            "Your identity is verified. Choose a strong new password.",
    };

    return (
        <main
            className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6"
            style={{
                background: `radial-gradient(ellipse at 50% 0%, #29271F 0%, ${BG} 48%, #101114 100%)`,
                color: CREAM,
            }}
        >
            <div className="pointer-events-none absolute -left-40 top-20 h-80 w-80 rounded-full bg-[#FFC93C]/[0.045] blur-[100px]" />
            <div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-[#FFC93C]/[0.035] blur-[110px]" />

            <div className="relative z-10 w-full max-w-[480px]">
                <div
                    className="overflow-hidden rounded-[28px] border border-white/[0.09] p-6 shadow-[0_30px_100px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:p-9"
                    style={{
                        background:
                            "linear-gradient(145deg,rgba(37,40,44,.97),rgba(25,27,31,.98))",
                    }}
                >
                    {/* Brand */}
                    <div className="mb-8 flex flex-col items-center text-center">
                        <div className="mb-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-2">
                            {logoUrl ? (
                                <img
                                    src={logoUrl}
                                    alt="Picknnovate"
                                    className="h-full w-full object-contain"
                                />
                            ) : (
                                <span className="text-xl font-black text-[#FFC93C]">
                                    P
                                </span>
                            )}
                        </div>

                        <h1 className="text-2xl font-bold tracking-tight text-[#F4F1EA]">
                            Picknnovate
                        </h1>

                        <p className="mt-1.5 text-xs tracking-wide text-[#F4F1EA]/45">
                            SECURE PASSWORD RECOVERY
                        </p>
                    </div>

                    {step !== "success" && (
                        <>
                            {/* Progress */}
                            <div className="mb-7 flex items-center justify-center gap-2">
                                {["Account", "Verify", "Password"].map(
                                    (item, index) => (
                                        <div
                                            key={item}
                                            className="flex flex-1 items-center gap-2"
                                        >
                                            <div
                                                className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                                                    index <= stepIndex
                                                        ? "bg-[#FFC93C]"
                                                        : "bg-white/10"
                                                }`}
                                            />
                                        </div>
                                    ),
                                )}
                            </div>

                            <div className="mb-7">
                                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#FFC93C]">
                                    {step === "details"
                                        ? "Account recovery"
                                        : step === "otp"
                                          ? "Identity verification"
                                          : "Final step"}
                                </p>

                                <h2 className="text-[25px] font-semibold tracking-tight text-[#F4F1EA] sm:text-[28px]">
                                    {titles[step]}
                                </h2>

                                <p className="mt-2 text-sm leading-6 text-[#F4F1EA]/55">
                                    {descriptions[step]}
                                </p>
                            </div>
                        </>
                    )}

                    {/* Account details */}
                    {step === "details" && (
                        <div className="space-y-5">
                            <div>
                                <label className="mb-2 block text-sm font-medium text-[#F4F1EA]/85">
                                    Account Type
                                </label>

                                <div className="grid grid-cols-2 gap-3">
                                    {(["admin", "staff"] as AccountType[]).map(
                                        (type) => {
                                            const selected =
                                                accountType === type;

                                            return (
                                                <button
                                                    key={type}
                                                    type="button"
                                                    onClick={() =>
                                                        setAccountType(type)
                                                    }
                                                    className={`rounded-xl border px-3 py-3.5 text-sm font-semibold transition-all ${
                                                        selected
                                                            ? "border-[#FFC93C] bg-[#FFC93C] text-[#14161A] shadow-[0_5px_18px_rgba(255,201,60,.12)]"
                                                            : "border-white/10 bg-white/[0.025] text-[#F4F1EA]/65 hover:border-white/25 hover:bg-white/[0.05]"
                                                    }`}
                                                >
                                                    {type === "admin"
                                                        ? "Studio Admin"
                                                        : "Staff"}
                                                </button>
                                            );
                                        },
                                    )}
                                </div>
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium text-[#F4F1EA]/85">
                                    {accountType === "admin"
                                        ? "Admin Username"
                                        : "Employee ID"}
                                </label>

                                <div className="relative">
                                    <input
                                        type="text"
                                        value={username}
                                        onChange={(event) =>
                                            setUsername(event.target.value)
                                        }
                                        placeholder={
                                            accountType === "admin"
                                                ? "Enter your username"
                                                : "Enter your Employee ID"
                                        }
                                        autoComplete="username"
                                        className="h-[52px] w-full rounded-xl border border-white/10 bg-[#14161A]/80 px-4 text-sm text-[#F4F1EA] outline-none transition placeholder:text-[#F4F1EA]/30 focus:border-[#FFC93C]/70 focus:ring-2 focus:ring-[#FFC93C]/10"
                                    />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={sendOtp}
                                disabled={loading}
                                className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFC93C] px-5 text-sm font-bold text-[#14161A] transition hover:-translate-y-0.5 hover:bg-[#FFD65F] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {loading ? "Sending OTP..." : "Send OTP"}
                                {!loading && <Mail size={17} />}
                            </button>
                        </div>
                    )}

                    {/* OTP */}
                    {step === "otp" && (
                        <div className="space-y-6">
                            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFC93C]/10 text-[#FFC93C]">
                                        <Mail size={19} />
                                    </div>

                                    <div className="min-w-0">
                                        <p className="text-xs text-[#F4F1EA]/45">
                                            Verification code sent to
                                        </p>
                                        <p className="mt-1 truncate text-sm font-semibold text-[#F4F1EA]">
                                            {maskedEmail}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <div className="mb-4 flex items-center justify-between">
                                    <label className="text-sm font-semibold text-[#F4F1EA]/85">
                                        Enter verification code
                                    </label>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#FFC93C]/80">
                                        6 DIGITS
                                    </span>
                                </div>

                                <LiquidOtpInput
                                    value={otp}
                                    onChange={(value) => {
                                        setOtp(value);
                                        setError("");
                                    }}
                                    disabled={loading}
                                />

                                <p className="mt-4 text-center text-xs text-[#F4F1EA]/40">
                                    Enter the code from your email to continue.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={verifyOtp}
                                disabled={loading || otp.length !== 6}
                                className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFC93C] px-5 text-sm font-bold text-[#14161A] transition hover:-translate-y-0.5 hover:bg-[#FFD65F] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                                {loading ? "Verifying..." : "Verify OTP"}
                                {!loading && <ShieldCheck size={18} />}
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setStep("details");
                                    setOtp("");
                                    setError("");
                                    setMessage("");
                                }}
                                disabled={loading}
                                className="w-full text-sm font-medium text-[#F4F1EA]/55 transition hover:text-[#FFC93C]"
                            >
                                Change account details
                            </button>
                        </div>
                    )}

                    {/* New password */}
                    {step === "password" && (
                        <div className="space-y-5">
                            <PasswordField
                                label="New Password"
                                value={newPassword}
                                onChange={setNewPassword}
                                placeholder="Enter new password"
                            />

                            <PasswordField
                                label="Confirm New Password"
                                value={confirmPassword}
                                onChange={setConfirmPassword}
                                placeholder="Re-enter new password"
                            />

                            <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-4">
                                <p className="mb-2 text-xs font-semibold text-[#FFC93C]">
                                    Password requirements
                                </p>

                                <ul className="space-y-2 text-xs text-[#F4F1EA]/55">
                                    <li className="flex items-center gap-2">
                                        <Check
                                            size={13}
                                            className="text-[#FFC93C]"
                                        />
                                        At least 8 characters
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <Check
                                            size={13}
                                            className="text-[#FFC93C]"
                                        />
                                        At least one uppercase letter
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <Check
                                            size={13}
                                            className="text-[#FFC93C]"
                                        />
                                        At least one special character
                                    </li>
                                </ul>
                            </div>

                            <button
                                type="button"
                                onClick={resetPassword}
                                disabled={loading}
                                className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFC93C] px-5 text-sm font-bold text-[#14161A] transition hover:-translate-y-0.5 hover:bg-[#FFD65F] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {loading
                                    ? "Updating Password..."
                                    : "Reset Password"}
                                {!loading && <LockKeyhole size={17} />}
                            </button>
                        </div>
                    )}

                    {/* Success */}
                    {step === "success" && (
                        <div className="space-y-5 py-3 text-center">
                            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#FFC93C]/30 bg-[#FFC93C]/10 text-[#FFC93C] shadow-[0_0_45px_rgba(255,201,60,.10)]">
                                <Check size={36} strokeWidth={2.5} />
                            </div>

                            <div>
                                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#FFC93C]">
                                    All done
                                </p>

                                <h2 className="text-2xl font-bold text-[#F4F1EA]">
                                    Password reset!
                                </h2>

                                <p className="mx-auto mt-3 max-w-[300px] text-sm leading-6 text-[#F4F1EA]/55">
                                    Your password has been updated successfully.
                                    You can now log in using your new password.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => router.push("/login")}
                                className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#FFC93C] px-5 text-sm font-bold text-[#14161A] transition hover:-translate-y-0.5 hover:bg-[#FFD65F]"
                            >
                                Back to Login
                                <ArrowLeft
                                    size={17}
                                    className="rotate-180"
                                />
                            </button>
                        </div>
                    )}

                    {/* Messages */}
                    {error && (
                        <div
                            role="alert"
                            className="mt-5 rounded-xl border border-red-400/20 bg-red-500/[0.08] p-3.5 text-sm leading-5 text-red-300"
                        >
                            {error}
                        </div>
                    )}

                    {message && step !== "success" && !error && (
                        <div
                            role="status"
                            className="mt-5 rounded-xl border border-[#FFC93C]/20 bg-[#FFC93C]/[0.07] p-3.5 text-sm leading-5 text-[#F4F1EA]/80"
                        >
                            {message}
                        </div>
                    )}

                    {step !== "success" && (
                        <button
                            type="button"
                            onClick={() => router.push("/login")}
                            className="mt-7 flex w-full items-center justify-center gap-2 text-sm font-medium text-[#F4F1EA]/40 transition hover:text-[#FFC93C]"
                        >
                            <ArrowLeft size={15} />
                            Back to Login
                        </button>
                    )}
                </div>

                <p className="mt-6 text-center text-[10px] tracking-wide text-[#F4F1EA]/25">
                    © {new Date().getFullYear()} PICKNNOVATE. ALL RIGHTS RESERVED.
                </p>
            </div>
        </main>
    );
}
