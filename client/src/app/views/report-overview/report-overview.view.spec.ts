import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatMenuTrigger } from '@angular/material/menu';
import { By } from '@angular/platform-browser';
import { EMPTY, of } from 'rxjs';
import { ProjectService } from '../../services/project.service';
import { ReportService } from '../../services/report.service';
import { ReportOverviewView } from './report-overview.view';

describe('ReportOverviewView', () => {
  let fixture: ComponentFixture<ReportOverviewView>;
  let generateReport: jasmine.Spy;

  const inMenu = (selector: string) =>
    document.querySelector<HTMLElement>(`.mat-mdc-menu-panel ${selector}`)!;
  const menuOpen = () =>
    fixture.debugElement
      .query(By.directive(MatMenuTrigger))
      .injector.get(MatMenuTrigger).menuOpen;

  beforeEach(async () => {
    generateReport = jasmine.createSpy('generateReport').and.returnValue(EMPTY);
    TestBed.configureTestingModule({
      imports: [ReportOverviewView],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: ReportService,
          useValue: { generateReport, loadReportsMetadata: () => of([]) },
        },
        {
          provide: ProjectService,
          useValue: {
            selectedProject: signal({ id: 'project-1', users: [] }),
            selectedProjectId: signal('project-1'),
            loadUsersOfProject: () => of([]),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(ReportOverviewView);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[aria-label="Add report"]').click();
    await fixture.whenStable();
  });

  for (const field of ['startDate', 'endDate']) {
    it(`keeps the menu open while entering the ${field}`, () => {
      const input = inMenu(`input[name="${field}"]`);
      input.click();
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Tab', keyCode: 9, bubbles: true }),
      );

      expect(menuOpen()).toBeTrue();
    });
  }

  it('generates a report and closes the menu', () => {
    inMenu('button[type="submit"]').click();

    expect(generateReport).toHaveBeenCalledOnceWith('project-1', null, null, []);
    expect(menuOpen()).toBeFalse();
  });
});
