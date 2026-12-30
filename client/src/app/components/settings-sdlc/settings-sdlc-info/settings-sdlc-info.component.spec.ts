import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { environment } from '../../../environment';
import { ProjectService } from '../../../services/project.service';
import { SettingsSdlcInfoDialog } from './settings-sdlc-info.component';

describe('SettingsSdlcInfoDialog', () => {
  it('shows the address the SDLC service receives GitHub webhooks on', () => {
    TestBed.configureTestingModule({
      imports: [SettingsSdlcInfoDialog],
      providers: [
        provideZonelessChangeDetection(),
        { provide: MatDialogRef, useValue: {} },
        {
          provide: ProjectService,
          useValue: { selectedProjectId: signal('project-1') },
        },
      ],
    });
    const fixture = TestBed.createComponent(SettingsSdlcInfoDialog);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      `${environment.sdlcUrl}/projects/project-1/webhook/github`,
    );
  });
});
