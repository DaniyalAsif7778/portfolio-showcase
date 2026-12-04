let gsapRuntimePromise: Promise<{
  gsap: typeof import("gsap").gsap;
  ScrollTrigger: typeof import("gsap/ScrollTrigger").ScrollTrigger;
  CustomEase: typeof import("gsap/CustomEase").CustomEase;
}> | null = null;

/** Load animation code only on screens where the portfolio uses scroll motion. */
export const loadGsapRuntime = () => {
  if (!gsapRuntimePromise) {
    gsapRuntimePromise = Promise.all([
      import("gsap"),
      import("gsap/ScrollTrigger"),
      import("gsap/CustomEase"),
    ]).then(([gsapModule, scrollTriggerModule, customEaseModule]) => {
      const { gsap } = gsapModule;
      const { ScrollTrigger } = scrollTriggerModule;
      const { CustomEase } = customEaseModule;
      gsap.registerPlugin(ScrollTrigger, CustomEase);
      CustomEase.create("editorial", "M0,0 C0.16,1 0.3,1 1,1");
      return { gsap, ScrollTrigger, CustomEase };
    });
  }

  return gsapRuntimePromise;
};
