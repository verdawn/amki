import { lazy } from "react";
import type { KcContext } from "../KcContext";
import type { I18n } from "../i18n";
import DefaultKcAccountTheme from "keycloakify/account";

const AccountTheme = lazy(() => import("keycloakify/account").then(({ KcAccountTheme }) => ({ default: KcAccountTheme })));

export default function KcAccountTheme(props: { kcContext: KcContext; i18n: I18n }) {
    // 기본 계정 테마를 사용하되, 필요시 커스터마이징 가능
    return <AccountTheme {...props} />;
}