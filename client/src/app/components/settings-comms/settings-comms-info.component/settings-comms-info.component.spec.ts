import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { environment } from '../../../environment';
import { SettingsCommsInfoDialog } from './settings-comms-info.component';

describe('SettingsCommsInfoDialog', () => {
  const configuredBotId = environment.discordBotId;

  afterEach(() => {
    environment.discordBotId = configuredBotId;
  });

  it('invites the configured Discord bot', () => {
    environment.discordBotId = '42';
    TestBed.configureTestingModule({
      imports: [SettingsCommsInfoDialog],
      providers: [
        provideZonelessChangeDetection(),
        { provide: MatDialogRef, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(SettingsCommsInfoDialog);
    fixture.detectChanges();

    const link: HTMLAnchorElement =
      fixture.nativeElement.querySelector('a[target="_blank"]');
    expect(link.href).toBe(
      'https://discord.com/oauth2/authorize?client_id=42&scope=bot&permissions=66560',
    );
  });
});
