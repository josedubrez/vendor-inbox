package com.vendorinbox.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.vendorinbox.mcp.FakeCatalogConfig;
import jakarta.servlet.http.Cookie;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties = "spring.ai.mcp.client.enabled=false")
@AutoConfigureMockMvc
@Testcontainers
@Import(FakeCatalogConfig.class)
class AuthApiTest {

    static final String PASSWORD = "VendorInbox#2026";
    static final String ADMIN = "admin@vendorinbox.local";
    static final String ANALYST = "analyst@vendorinbox.local";
    static final String VIEWER = "viewer@vendorinbox.local";
    static final JsonMapper MAPPER = new JsonMapper();

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired MockMvc mvc;
    @Autowired JdbcClient jdbc;
    @Autowired org.springframework.security.crypto.password.PasswordEncoder encoder;

    @org.junit.jupiter.api.AfterEach
    void removeTemporaryUsers() {
        jdbc.sql("DELETE FROM app_user WHERE email LIKE 'tmp-%'").update();
    }

    private String createUser(String role) {
        String email = "tmp-" + UUID.randomUUID() + "@vendorinbox.local";
        jdbc.sql("INSERT INTO app_user (id, email, display_name, password_hash, role, enabled) "
                        + "VALUES (:id, :email, 'Temporary', :hash, :role, true)")
                .param("id", UUID.randomUUID()).param("email", email)
                .param("hash", encoder.encode(PASSWORD)).param("role", role).update();
        return email;
    }

    private ResultActions login(String email, String password, String ip) throws Exception {
        String body = MAPPER.writeValueAsString(java.util.Map.of("email", email, "password", password));
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body)
                .with(request -> {
                    request.setRemoteAddr(ip);
                    return request;
                }));
    }

    private JsonNode loginOk(String email) throws Exception {
        MvcResult result = login(email, PASSWORD, "10.9.9.9").andExpect(status().isOk()).andReturn();
        return MAPPER.readTree(result.getResponse().getContentAsString());
    }

    private String bearer(String email) throws Exception {
        return "Bearer " + loginOk(email).get("accessToken").asString();
    }

    private ResultActions submitWithBearer(String bearer, String content) throws Exception {
        String body = MAPPER.writeValueAsString(java.util.Map.of("vendorId", "auth-" + UUID.randomUUID(),
                "content", content));
        return mvc.perform(post("/api/vendor-documents").contentType(MediaType.APPLICATION_JSON).content(body)
                .header("Authorization", bearer));
    }

    @Test
    void loginReturnsTokenUserAndSessionCookie() throws Exception {
        login(ANALYST, PASSWORD, "10.0.0.1")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.expiresInSeconds").value(3600))
                .andExpect(jsonPath("$.user.email").value(ANALYST))
                .andExpect(jsonPath("$.user.displayName").value("Analista Vendor Inbox"))
                .andExpect(jsonPath("$.user.role").value("ANALYST"))
                .andExpect(header().string("Set-Cookie", containsString("vi_session=")))
                .andExpect(header().string("Set-Cookie", containsString("HttpOnly")))
                .andExpect(header().string("Set-Cookie", containsString("SameSite=Lax")))
                .andExpect(header().string("Set-Cookie", containsString("Path=/")))
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=3600")))
                .andExpect(header().string("Set-Cookie", not(containsString("Secure"))));
    }

    @Test
    void unknownEmailAndWrongPasswordGetTheSameGenericResponse() throws Exception {
        String unknown = login("nobody@vendorinbox.local", PASSWORD, "10.0.1.1")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").value("Email o contraseña incorrectos"))
                .andReturn().getResponse().getContentAsString();
        String wrong = login(ADMIN, "wrong-password", "10.0.1.2")
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
        assertThat(wrong).isEqualTo(unknown);
    }

    @Test
    void tokenOfAUserDisabledAfterLoginIsRejected() throws Exception {
        String email = createUser("ANALYST");
        String bearer = bearer(email);
        mvc.perform(get("/api/auth/me").header("Authorization", bearer)).andExpect(status().isOk());
        jdbc.sql("UPDATE app_user SET enabled = false WHERE email = :email").param("email", email).update();
        mvc.perform(get("/api/auth/me").header("Authorization", bearer)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/vendor-documents").header("Authorization", bearer)).andExpect(status().isUnauthorized());
    }

    @Test
    void tokenIsRejectedWhenTheUserRoleChangedAfterLogin() throws Exception {
        String email = createUser("VIEWER");
        String bearer = bearer(email);
        jdbc.sql("UPDATE app_user SET role = 'ADMIN' WHERE email = :email").param("email", email).update();
        mvc.perform(get("/api/auth/me").header("Authorization", bearer)).andExpect(status().isUnauthorized());
    }

    @Test
    void successfulLoginsNeverConsumeTheLockoutBudget() throws Exception {
        for (int i = 0; i < 8; i++) {
            login(ANALYST, PASSWORD, "10.8.8.8").andExpect(status().isOk());
        }
        login(ANALYST, "wrong-guess", "10.8.8.8").andExpect(status().isUnauthorized());
        login(ANALYST, PASSWORD, "10.8.8.8").andExpect(status().isOk());
    }

    @Test
    void failuresFollowedBySuccessResetTheBudget() throws Exception {
        for (int i = 0; i < 4; i++) {
            login(VIEWER, "wrong-guess", "10.6.6.6").andExpect(status().isUnauthorized());
        }
        login(VIEWER, PASSWORD, "10.6.6.6").andExpect(status().isOk());
        for (int i = 0; i < 4; i++) {
            login(VIEWER, "wrong-guess", "10.6.6.6").andExpect(status().isUnauthorized());
        }
        login(VIEWER, PASSWORD, "10.6.6.6").andExpect(status().isOk());
    }

    @Test
    void concurrentWrongPasswordsNeverEvaluateMoreThanFiveGuessesPerWindow() throws Exception {
        int attempts = 30;
        java.util.concurrent.ExecutorService pool = java.util.concurrent.Executors.newFixedThreadPool(attempts);
        java.util.concurrent.CountDownLatch start = new java.util.concurrent.CountDownLatch(1);
        java.util.List<java.util.concurrent.Future<Integer>> results = new java.util.ArrayList<>();
        for (int i = 0; i < attempts; i++) {
            results.add(pool.submit(() -> {
                start.await();
                return login("race@vendorinbox.local", "wrong-guess", "10.7.7.7").andReturn().getResponse().getStatus();
            }));
        }
        start.countDown();
        int unauthorized = 0;
        int tooMany = 0;
        for (java.util.concurrent.Future<Integer> result : results) {
            int code = result.get(60, java.util.concurrent.TimeUnit.SECONDS);
            if (code == 401) {
                unauthorized++;
            } else if (code == 429) {
                tooMany++;
            }
        }
        pool.shutdown();
        assertThat(unauthorized).isEqualTo(5);
        assertThat(tooMany).isEqualTo(attempts - 5);
    }

    @Test
    void fiveFailuresLockTheIpAndEmailPairWithTooManyRequests() throws Exception {
        for (int i = 0; i < 5; i++) {
            login(VIEWER, "wrong-" + i, "10.0.2.1").andExpect(status().isUnauthorized());
        }
        login(VIEWER, PASSWORD, "10.0.2.1")
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.status").value(429))
                .andExpect(jsonPath("$.error").value("Too Many Requests"))
                .andExpect(jsonPath("$.message").isNotEmpty());
        login(VIEWER, PASSWORD, "10.0.2.2").andExpect(status().isOk());
        login(ADMIN, PASSWORD, "10.0.2.1").andExpect(status().isOk());
    }

    @Test
    void meWorksWithCookieAndWithBearer() throws Exception {
        String token = loginOk(ADMIN).get("accessToken").asString();
        mvc.perform(get("/api/auth/me").cookie(new Cookie("vi_session", token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(ADMIN))
                .andExpect(jsonPath("$.displayName").value("Admin Vendor Inbox"))
                .andExpect(jsonPath("$.role").value("ADMIN"));
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(ADMIN))
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void bearerHeaderWinsOverCookie() throws Exception {
        String viewerToken = loginOk(VIEWER).get("accessToken").asString();
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + viewerToken)
                        .cookie(new Cookie("vi_session", "garbage")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("VIEWER"));
    }

    @Test
    void unauthenticatedRequestsGetJsonUnauthorized() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist("Location"))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").isNotEmpty());
        mvc.perform(get("/api/vendor-documents")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer not-a-token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
        mvc.perform(post("/api/vendor-documents").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void staleCookieDoesNotBreakLoginOrStaticRoutes() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ADMIN + "\",\"password\":\"" + PASSWORD + "\"}")
                        .cookie(new Cookie("vi_session", "stale")).with(request -> {
                            request.setRemoteAddr("10.0.3.1");
                            return request;
                        }))
                .andExpect(status().isOk());
        mvc.perform(get("/").cookie(new Cookie("vi_session", "stale"))).andExpect(status().is(not(401)));
    }

    @Test
    void viewerCanReadButCannotSubmit() throws Exception {
        String viewer = bearer(VIEWER);
        mvc.perform(get("/api/vendor-documents").header("Authorization", viewer)).andExpect(status().isOk());
        submitWithBearer(viewer, "FACTURA A viewer")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void analystAndAdminCanSubmit() throws Exception {
        submitWithBearer(bearer(ANALYST), "FACTURA A analyst " + UUID.randomUUID()).andExpect(status().isCreated());
        submitWithBearer(bearer(ADMIN), "FACTURA A admin " + UUID.randomUUID()).andExpect(status().isCreated());
    }

    @Test
    void cookieAuthenticatedUnsafeRequestsNeedTheCsrfHeader() throws Exception {
        String token = loginOk(ANALYST).get("accessToken").asString();
        String body = "{\"vendorId\":\"csrf-vendor\",\"content\":\"FACTURA A csrf " + UUID.randomUUID() + "\"}";
        mvc.perform(post("/api/vendor-documents").contentType(MediaType.APPLICATION_JSON).content(body)
                        .cookie(new Cookie("vi_session", token)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").isNotEmpty());
        mvc.perform(post("/api/vendor-documents").contentType(MediaType.APPLICATION_JSON).content(body)
                        .cookie(new Cookie("vi_session", token)).header("X-Vendor-Inbox-Csrf", "0"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/vendor-documents").contentType(MediaType.APPLICATION_JSON).content(body)
                        .cookie(new Cookie("vi_session", token)).header("X-Vendor-Inbox-Csrf", "1"))
                .andExpect(status().isCreated());
    }

    @Test
    void bearerAuthenticatedUnsafeRequestsDoNotNeedTheCsrfHeader() throws Exception {
        submitWithBearer(bearer(ANALYST), "FACTURA A bearer " + UUID.randomUUID()).andExpect(status().isCreated());
    }

    @Test
    void logoutReturnsNoContentAndClearsTheCookie() throws Exception {
        String token = loginOk(VIEWER).get("accessToken").asString();
        mvc.perform(post("/api/auth/logout").cookie(new Cookie("vi_session", token))
                        .header("X-Vendor-Inbox-Csrf", "1"))
                .andExpect(status().isNoContent())
                .andExpect(header().string("Set-Cookie", containsString("vi_session=;")))
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")))
                .andExpect(header().string("Set-Cookie", containsString("Path=/")));
    }

    @Test
    void flywaySeedsTheThreeDemoUsersWithBcryptHashes() {
        assertThat(jdbc.sql("SELECT email || ':' || role FROM app_user ORDER BY email").query(String.class).list())
                .containsExactly(ADMIN + ":ADMIN", ANALYST + ":ANALYST", VIEWER + ":VIEWER");
        assertThat(jdbc.sql("SELECT count(*) FROM app_user WHERE password_hash LIKE '$2a$10$%'")
                .query(Long.class).single()).isEqualTo(3L);
    }

    @Test
    void everySeededUserCanLogInWithTheDemoPassword() throws Exception {
        loginOk(ADMIN);
        loginOk(ANALYST);
        loginOk(VIEWER);
    }

    @Test
    void sampleDocumentsAreListedAndReadable() throws Exception {
        String viewer = bearer(VIEWER);
        MvcResult list = mvc.perform(get("/api/vendor-documents").header("Authorization", viewer))
                .andExpect(status().isOk()).andReturn();
        JsonNode docs = MAPPER.readTree(list.getResponse().getContentAsString());
        java.util.List<JsonNode> seeded = new java.util.ArrayList<>();
        docs.forEach(d -> {
            if (d.get("id").asString().startsWith("a0000000-0000-4000-8000-")) {
                seeded.add(d);
            }
        });
        assertThat(seeded).hasSize(10);
        assertThat(seeded).extracting(d -> d.get("docType").asString()).containsOnly("FACTURA_PROVEEDOR",
                "ORDEN_COMPRA_PROVEEDOR", "REMITO_ENTREGA", "NOTA_CREDITO", "PEDIDO_COTIZACION");
        assertThat(seeded).extracting(d -> d.get("priority").asString()).contains("P0", "P1", "P2", "P3");
        assertThat(seeded).extracting(d -> d.get("processingStatus").asString())
                .contains("CLASSIFIED", "NEEDS_REVIEW");
        for (JsonNode d : seeded) {
            mvc.perform(get("/api/vendor-documents/" + d.get("id").asString()).header("Authorization", viewer))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.result.priorityReason").isNotEmpty())
                    .andExpect(jsonPath("$.result.extractedFields.issuerName").isNotEmpty())
                    .andExpect(jsonPath("$.result.suggestedActions[0].code").isNotEmpty());
        }
    }

    @Test
    void pendingSyncIsOnlyUsedForCleanClassifiedSamples() {
        assertThat(jdbc.sql("""
                SELECT count(*) FROM vendor_document WHERE idempotency_key LIKE 'seed-%'
                AND sync_status = 'PENDING_SYNC'
                AND (processing_status <> 'CLASSIFIED' OR jsonb_array_length(missing_fields) > 0
                     OR jsonb_array_length(validation_warnings) > 0)""").query(Long.class).single()).isZero();
        assertThat(jdbc.sql("""
                SELECT count(DISTINCT content_format) FROM vendor_document WHERE idempotency_key LIKE 'seed-%'""")
                .query(Long.class).single()).isEqualTo(4L);
    }
}
