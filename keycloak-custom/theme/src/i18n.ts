import { useI18n as useI18nBase } from "keycloakify/login";
import type { KcContext } from "./KcContext";

type KcContextLike = {
    locale?: {
        currentLanguageTag: string;
    };
};

const extraMessages = {
    "ko": {
        // 한국어 메시지
        "loginTitle": "AMKI에 로그인",
        "loginWelcome": "AMKI 플랫폼에 오신 것을 환영합니다",
        "usernameOrEmail": "사용자명 또는 이메일",
        "password": "비밀번호",
        "signIn": "로그인",
        "register": "회원가입",
        "forgotPassword": "비밀번호를 잊으셨나요?",
        "rememberMe": "로그인 상태 유지"
    },
    "en": {
        // 영어 메시지  
        "loginTitle": "Sign in to AMKI",
        "loginWelcome": "Welcome to AMKI Platform",
        "usernameOrEmail": "Username or email",
        "password": "Password", 
        "signIn": "Sign In",
        "register": "Register",
        "forgotPassword": "Forgot Password?",
        "rememberMe": "Remember me"
    }
};

export const { useI18n } = useI18nBase({
    extraMessages
});

export type I18n = NonNullable<ReturnType<typeof useI18n>>;