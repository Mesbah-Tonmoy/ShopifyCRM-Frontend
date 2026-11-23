import Echo from 'laravel-echo';
import Pusher, { type Channel, type ChannelAuthorizationCallback } from 'pusher-js';
import { apiService, BACKEND_URL } from '@/config/api';

declare global {
    interface Window {
        Pusher: typeof Pusher;
    }
}

window.Pusher = Pusher;

const echo = new Echo({
    broadcaster: 'reverb',
    key: import.meta.env.VITE_REVERB_APP_KEY,
    wsHost: import.meta.env.VITE_REVERB_HOST,
    wsPort: import.meta.env.VITE_REVERB_PORT ?? 80,
    wssPort: import.meta.env.VITE_REVERB_PORT ?? 443,
    forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? 'https') === 'https',
    enabledTransports: ['ws', 'wss'],
    // Private channels are authorised with the same cookie session as the
    // rest of the SPA, so the request carries cookies and the CSRF header.
    authorizer: (channel: Channel) => {
        return {
            authorize: (socketId: string, callback: ChannelAuthorizationCallback) => {
                apiService.writeHeaders()
                    .then(headers => fetch(`${BACKEND_URL}/api/broadcasting/auth`, {
                        method: 'POST',
                        credentials: 'include',
                        headers,
                        body: JSON.stringify({
                            socket_id: socketId,
                            channel_name: channel.name
                        })
                    }))
                    .then(response => response.json())
                    .then(data => {
                        callback(null, data);
                    })
                    .catch(error => {
                        callback(error, null);
                    });
            }
        };
    },
});

export default echo;
