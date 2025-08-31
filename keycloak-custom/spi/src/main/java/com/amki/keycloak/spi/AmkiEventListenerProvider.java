package com.amki.keycloak.spi;

import org.jboss.logging.Logger;
import org.keycloak.events.Event;
import org.keycloak.events.EventListenerProvider;
import org.keycloak.events.admin.AdminEvent;
import org.keycloak.models.KeycloakSession;

/**
 * AMKI Custom Event Listener
 * 사용자 로그인, 로그아웃, 등록 등의 이벤트를 감지하고 처리합니다.
 */
public class AmkiEventListenerProvider implements EventListenerProvider {
    
    private static final Logger logger = Logger.getLogger(AmkiEventListenerProvider.class);
    private final KeycloakSession session;
    
    public AmkiEventListenerProvider(KeycloakSession session) {
        this.session = session;
    }
    
    @Override
    public void onEvent(Event event) {
        logger.infof("AMKI Event: %s for user %s in realm %s", 
                    event.getType(), 
                    event.getUserId(), 
                    event.getRealmId());
        
        switch (event.getType()) {
            case LOGIN:
                handleUserLogin(event);
                break;
            case LOGOUT:
                handleUserLogout(event);
                break;
            case REGISTER:
                handleUserRegistration(event);
                break;
            case LOGIN_ERROR:
                handleLoginError(event);
                break;
            default:
                logger.debugf("Unhandled event type: %s", event.getType());
                break;
        }
    }
    
    @Override
    public void onEvent(AdminEvent event, boolean includeRepresentation) {
        logger.infof("AMKI Admin Event: %s by %s in realm %s", 
                    event.getOperationType(),
                    event.getAuthDetails().getUserId(),
                    event.getRealmId());
        
        // Admin 이벤트 처리 로직
        switch (event.getOperationType()) {
            case CREATE:
                handleAdminCreate(event);
                break;
            case UPDATE:
                handleAdminUpdate(event);
                break;
            case DELETE:
                handleAdminDelete(event);
                break;
            default:
                logger.debugf("Unhandled admin event: %s", event.getOperationType());
                break;
        }
    }
    
    @Override
    public void close() {
        // 리소스 정리
    }
    
    private void handleUserLogin(Event event) {
        logger.infof("User %s logged in successfully", event.getUserId());
        
        // 여기에 로그인 성공 시 처리할 로직 추가
        // 예: 사용자 활동 로그 저장, 마지막 로그인 시간 업데이트 등
        try {
            // AMKI 서비스에 로그인 이벤트 전송
            notifyAmkiService("user-login", event);
        } catch (Exception e) {
            logger.errorf("Failed to notify AMKI service of login event: %s", e.getMessage());
        }
    }
    
    private void handleUserLogout(Event event) {
        logger.infof("User %s logged out", event.getUserId());
        
        try {
            // AMKI 서비스에 로그아웃 이벤트 전송
            notifyAmkiService("user-logout", event);
        } catch (Exception e) {
            logger.errorf("Failed to notify AMKI service of logout event: %s", e.getMessage());
        }
    }
    
    private void handleUserRegistration(Event event) {
        logger.infof("New user registered: %s", event.getUserId());
        
        try {
            // AMKI 서비스에 회원가입 이벤트 전송
            notifyAmkiService("user-registration", event);
        } catch (Exception e) {
            logger.errorf("Failed to notify AMKI service of registration event: %s", e.getMessage());
        }
    }
    
    private void handleLoginError(Event event) {
        logger.warnf("Login error for user %s: %s", event.getUserId(), event.getError());
        
        try {
            // AMKI 서비스에 로그인 실패 이벤트 전송
            notifyAmkiService("login-error", event);
        } catch (Exception e) {
            logger.errorf("Failed to notify AMKI service of login error: %s", e.getMessage());
        }
    }
    
    private void handleAdminCreate(AdminEvent event) {
        logger.infof("Admin created resource: %s", event.getResourcePath());
    }
    
    private void handleAdminUpdate(AdminEvent event) {
        logger.infof("Admin updated resource: %s", event.getResourcePath());
    }
    
    private void handleAdminDelete(AdminEvent event) {
        logger.infof("Admin deleted resource: %s", event.getResourcePath());
    }
    
    private void notifyAmkiService(String eventType, Event event) {
        // AMKI 마이크로서비스에 이벤트 알림을 보내는 로직
        // 예: HTTP 요청, 메시지 큐, 웹훅 등
        
        logger.debugf("Notifying AMKI service of %s event for user %s", eventType, event.getUserId());
        
        // TODO: 실제 AMKI 서비스와의 통합 구현
        // - REST API 호출
        // - 메시지 큐 발행
        // - 데이터베이스 업데이트
    }
}