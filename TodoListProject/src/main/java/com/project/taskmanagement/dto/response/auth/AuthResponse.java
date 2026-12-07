package com.project.taskmanagement.dto.response.auth;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        LoginTaskReminderResponse taskReminder
) {
    public AuthResponse(String accessToken, String refreshToken) {
        this(accessToken, refreshToken, null);
    }
}
