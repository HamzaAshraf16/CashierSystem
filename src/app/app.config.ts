import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter , withHashLocation, withInMemoryScrolling, withViewTransitions  } from '@angular/router';

import { routes } from './app.routes';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideHttpClient, withFetch } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes,
       withInMemoryScrolling({scrollPositionRestoration: 'top'}),
       withViewTransitions()
  
    ), 
    provideClientHydration(withEventReplay()),
    provideHttpClient(withFetch())
   
  ]
};
