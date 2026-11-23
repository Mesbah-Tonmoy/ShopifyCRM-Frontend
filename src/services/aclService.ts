import { apiService } from '@/config/api';
import { withPasswordConfirmation } from '@/services/accountService';
import type { Permission, Role, User as AuthUser } from '@/types';

export type { Permission, Role };

/** A user as the accounts list returns it. */
export type User = Pick<
    AuthUser,
    'id' | 'name' | 'email' | 'image' | 'roles' | 'status' | 'invite_expired' | 'two_factor_enabled' | 'invited_at' | 'last_login_at'
>;

/**
 * What the users page sends on create/update. There is no password: a new
 * user is emailed an invite and chooses their own.
 */
export interface UserPayload {
    name?: string;
    email?: string;
    roles?: number[];
}

export interface RolePayload {
    name: string;
    description: string;
    permissions: number[];
}

export interface PermissionPayload {
    name: string;
    slug: string;
    description?: string;
}

/** User and role deletes always confirm with a message, e.g. "Role deleted successfully". */
export interface DeleteResponse {
    success: boolean;
    message: string;
    data: null;
}

export const aclService = {
    // User Management
    async getUsers() {
        return apiService.get<User[]>('/users');
    },
    async createUser(data: UserPayload) {
        return apiService.post<User>('/users', data);
    },
    /** Asks for the admin's password first if it was not confirmed recently. Null if cancelled. */
    async updateUser(id: number, data: UserPayload) {
        return withPasswordConfirmation(() => apiService.put<User>(`/users/${id}`, data));
    },
    async deleteUser(id: number) {
        return apiService.delete<null>(`/users/${id}`) as Promise<DeleteResponse>;
    },
    /** Email a fresh invite link; the previous one stops working. */
    async resendInvite(id: number) {
        return apiService.post<User>(`/users/${id}/resend-invite`);
    },
    /** For someone who lost their phone and recovery codes. */
    async resetTwoFactor(id: number) {
        return withPasswordConfirmation(() => apiService.delete<User>(`/users/${id}/two-factor`));
    },

    // Role Management
    async getRoles() {
        return apiService.get<Role[]>('/roles');
    },
    async createRole(data: RolePayload) {
        return apiService.post<Role>('/roles', data);
    },
    async updateRole(id: number, data: RolePayload) {
        return apiService.put<Role>(`/roles/${id}`, data);
    },
    async deleteRole(id: number) {
        return apiService.delete<null>(`/roles/${id}`) as Promise<DeleteResponse>;
    },

    // Permission Management
    async getPermissions() {
        return apiService.get<Permission[]>('/permissions');
    },
    async createPermission(data: PermissionPayload) {
        return apiService.post<Permission>('/permissions', data);
    },
    async updatePermission(id: number, data: PermissionPayload) {
        return apiService.put<Permission>(`/permissions/${id}`, data);
    },
    async deletePermission(id: number) {
        return apiService.delete(`/permissions/${id}`);
    },
};
