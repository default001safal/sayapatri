import { router } from 'expo-router';

export type TabHref = '/' | '/discover' | '/mala' | '/inbox' | '/profile';

/**
 * Switch to a tab from anywhere.
 * From a pushed screen (vendor profile, browse) a plain `navigate` stacks a second copy of the
 * tabs on top, so close the pushed screens first and land on the existing tabs.
 */
export function goToTab(href: TabHref) {
  if (router.canDismiss()) {
    router.dismissTo(href);
  } else {
    router.navigate(href);
  }
}

export const goBack = (fallback: TabHref = '/') =>
  router.canGoBack() ? router.back() : router.replace(fallback);
