import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function animateCardsEntry(container) {
  if (!container || prefersReducedMotion()) return;
  const cards = container.querySelectorAll('.animate-card');
  if (!cards.length) return;
  gsap.fromTo(
    cards,
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, ease: 'power2.out', clearProps: 'transform' }
  );
}

export function animateLandingSections(container) {
  if (!container || prefersReducedMotion()) return () => {};
  const ctx = gsap.context(() => {
    const sections = container.querySelectorAll('.reveal-section');
    sections.forEach((sec) => {
      gsap.fromTo(
        sec,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.55,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: sec,
            start: 'top 85%',
            once: true,
          },
        }
      );
    });
  }, container);

  return () => ctx.revert();
}

export function animateCounter(element, targetValue) {
  if (!element) return;
  if (prefersReducedMotion()) {
    element.textContent = String(targetValue);
    return;
  }
  const obj = { val: 0 };
  gsap.to(obj, {
    val: targetValue,
    duration: 1.1,
    ease: 'power2.out',
    onUpdate: () => {
      element.textContent = Math.round(obj.val).toLocaleString();
    },
  });
}
