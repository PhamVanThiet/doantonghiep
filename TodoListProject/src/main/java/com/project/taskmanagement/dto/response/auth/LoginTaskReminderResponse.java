package com.project.taskmanagement.dto.response.auth;

public record LoginTaskReminderResponse(
        String username,
        long pendingTaskCount,
        long totalAssignedTasks,
        String title,
        String message
) {}
