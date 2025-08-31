package com.amki.keycloak.spi;

import org.keycloak.Config;
import org.keycloak.events.EventListenerProvider;
import org.keycloak.events.EventListenerProviderFactory;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;

public class AmkiEventListenerProviderFactory implements EventListenerProviderFactory {
    
    private static final String PROVIDER_ID = "amki-event-listener";
    
    @Override
    public EventListenerProvider create(KeycloakSession session) {
        return new AmkiEventListenerProvider(session);
    }
    
    @Override
    public void init(Config.Scope config) {
        // 초기화 로직
    }
    
    @Override
    public void postInit(KeycloakSessionFactory factory) {
        // 초기화 후 로직
    }
    
    @Override
    public void close() {
        // 정리 로직
    }
    
    @Override
    public String getId() {
        return PROVIDER_ID;
    }
}