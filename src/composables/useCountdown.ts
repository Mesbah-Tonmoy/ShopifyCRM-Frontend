import { onUnmounted, ref } from 'vue';

/**
 * A seconds countdown, e.g. "Resend code in 42s". `remaining` hits 0 when done.
 */
export function useCountdown() {
  const remaining = ref(0);
  let timer: number | undefined;

  const stop = () => {
    window.clearInterval(timer);
    timer = undefined;
  };

  const start = (seconds: number) => {
    stop();
    remaining.value = seconds;
    timer = window.setInterval(() => {
      remaining.value = Math.max(remaining.value - 1, 0);
      if (!remaining.value) stop();
    }, 1000);
  };

  onUnmounted(stop);

  return { remaining, start };
}
