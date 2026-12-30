import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ReportApi } from './report.api';

describe('ReportApi', () => {
  it('includes the whole last day of the period', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    const day = new Date(2026, 11, 30);

    TestBed.inject(ReportApi).generateReport('project-1', day, day).subscribe();

    const { request } = TestBed.inject(HttpTestingController).expectOne((r) =>
      r.url.includes('/projects/project-1/summary'),
    );
    const params = new URL(request.url, 'http://localhost').searchParams;
    expect(Number(params.get('startTime'))).toBe(day.getTime());
    expect(Number(params.get('endTime'))).toBe(
      new Date(2026, 11, 31).getTime() - 1,
    );
  });
});
