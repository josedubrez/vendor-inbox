import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Component } from '@angular/core';
import { App } from './app';

@Component({ template: '<p>pantalla</p>' })
class Screen {}

describe('App', () => {
  it('renders the routed screen', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '', component: Screen }])] });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('pantalla');
  });
});
