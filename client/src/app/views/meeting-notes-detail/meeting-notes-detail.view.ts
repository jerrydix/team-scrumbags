import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { MeetingNotesApi } from '../../services/meeting-notes.api';
import { ActivatedRoute, Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, finalize } from 'rxjs/operators';
import { EMPTY } from 'rxjs';

@Component({
  selector: 'app-meeting-notes-detail',
  templateUrl: './meeting-notes-detail.view.html',
  styleUrl: './meeting-notes-detail.view.scss',
  imports: [MatProgressSpinnerModule],
})
export class MeetingNotesDetailView implements OnInit, OnDestroy {
  private meetingNoteApi = inject(MeetingNotesApi);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);

  private projectId: string | null = null;
  private noteId: string | null = null;

  fileUrl = signal<string | null>(null);
  isLoading = signal(false);

  ngOnInit(): void {
    this.projectId = this.route.snapshot.paramMap.get('projectId');
    this.noteId = this.route.snapshot.paramMap.get('meetingId');

    this.loadFile();
  }

  ngOnDestroy(): void {
    const url = this.fileUrl();
    if (url) {
      URL.revokeObjectURL(url);
    }
  }

  private loadFile() {
    if (!this.projectId || !this.noteId) {
      console.error('Project ID or Note ID is missing');
      this.router.navigate(['/']);
      return;
    }

    this.isLoading.set(true);
    this.meetingNoteApi
      .getMeetingNoteFile(this.projectId, this.noteId)
      .pipe(
        catchError((error) => {
          this.snackBar.open(
            `Error fetching meeting note: ${error.message}`,
            'Close',
            { duration: 3000 }
          );
          return EMPTY;
        }),
        finalize(() => this.isLoading.set(false))
      )
      .subscribe((file) => this.fileUrl.set(URL.createObjectURL(file)));
  }
}
