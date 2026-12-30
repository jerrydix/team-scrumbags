import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { environment } from '../../environment';
import { MeetingNotesDetailView } from './meeting-notes-detail.view';

describe('MeetingNotesDetailView', () => {
  let fixture: ComponentFixture<MeetingNotesDetailView>;
  let http: HttpTestingController;
  const url = `${environment.meetingNotesUrl}/projects/project-1/transcripts/note-1/audio`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MeetingNotesDetailView],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                projectId: 'project-1',
                meetingId: 'note-1',
              }),
            },
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MeetingNotesDetailView);
  });

  afterEach(() => http.verify());

  it('should play the file it fetched through HttpClient', async () => {
    await fixture.whenStable();
    http.expectOne(url).flush(new Blob(['audio'], { type: 'audio/mp3' }));
    await fixture.whenStable();

    const player = fixture.nativeElement.querySelector('video');
    expect(player.src).toMatch(/^blob:/);
  });

  it('should release the file when the page is closed', async () => {
    const revoke = spyOn(URL, 'revokeObjectURL').and.callThrough();
    await fixture.whenStable();
    http.expectOne(url).flush(new Blob(['audio'], { type: 'audio/mp3' }));
    const fileUrl = fixture.componentInstance.fileUrl();

    fixture.destroy();

    expect(revoke).toHaveBeenCalledOnceWith(fileUrl!);
  });

  it('should show no player when the file cannot be loaded', async () => {
    await fixture.whenStable();
    http
      .expectOne(url)
      .flush(new Blob(), { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('video')).toBeNull();
    expect(fixture.componentInstance.isLoading()).toBeFalse();
  });
});
