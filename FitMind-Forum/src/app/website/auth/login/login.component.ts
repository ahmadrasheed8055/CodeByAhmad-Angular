import {
  Component,
  OnInit,
  NgModule,
  inject,
  viewChild,
  ElementRef,
  ViewChild,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { UserLoginDTO } from '../../../Model/AppUsers';
import { CommonModule } from '@angular/common';
import { MasterService } from '../../../Shared/master.service';
import { AuthService } from '../../../Shared/auth.service';
import { PendingActionService } from '../../../Shared/pending-action.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  imports: [FormsModule, CommonModule, ReactiveFormsModule],

  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
})
export class LoginComponent implements OnInit {
  user: UserLoginDTO = {
    Email: '',
    HashedPassword: '',
  };

  formData!: FormGroup;
  registerModal: string = '#registerModal';
  emailVarificationModal: string = '#emailVarificationModal';
  services = inject(MasterService);
  authServices = inject(AuthService);
  pendingActionService = inject(PendingActionService);
  route = inject(Router);
  errorMessage: string = '';
  loginBtn: string = 'Login';
  loginBtnLoading: boolean = false;
  hidePassword: boolean = true;
  @ViewChild('closeLoginModal', { static: false }) closeButton!: ElementRef;

  ngAfterViewInit() {
    // console.log('Modal close button initialized:', this.closeButton);
  }

  constructor() {
    // this.user = new UserLoginDTO();
  }

  ngOnInit() {
    this.formData = new FormGroup({
      email: new FormControl('', [
        Validators.required,
        Validators.email,
      ]),
      password: new FormControl('', [Validators.required]),
    });
  }

  // viewModal:boolean=false;
  closeModal() {
    const closeBtn = document.querySelector('.btn-close') as HTMLElement;
    if (closeBtn) {
      closeBtn.click();
      this.formData.reset();
      this.errorMessage = '';
      this.loginBtnLoading = false;
      this.hidePassword = true;
    }
  }

  afterLogin() {
    if (sessionStorage.getItem('appUserId')) {
      this.authServices.setAppUser();
      this.authServices.setAppUserId(Number(sessionStorage.getItem('appUserId')));
      this.authServices.getAllPosts();
    }
  }

  login() {
    if (this.formData.valid) {
      this.loginBtn = 'Loading...';
      this.loginBtnLoading = true;
      const formValues = this.formData.value;
      this.user = {
        Email: formValues.email,
        HashedPassword: formValues.password,
      };

      this.services.loginUser(this.user).subscribe({
        next: (result) => {

          sessionStorage.setItem('token', result.token);
          sessionStorage.setItem('appUserId', result.userId.toString());

          const hasPending = this.pendingActionService.hasPendingAction();

          const completeLogin = () => {
            this.loginBtn = 'Login';
            this.loginBtnLoading = false;
            this.closeButton.nativeElement.click();
            this.afterLogin();
            this.closeModal();
            // Emit login success signal for pending action replay
            this.authServices.loginSuccess$.next(result.userId);
          };

          if (hasPending) {
            // Stay on current page — don't navigate to /home
            completeLogin();
          } else {
            // Normal flow — navigate to home
            this.route.navigate(['/home']).then(() => {
              completeLogin();
            });
          }
        },
        error: (error) => {
          this.loginBtn = 'Login';
          this.loginBtnLoading = false;
      
          if (error.status === 404) {
            this.errorMessage = 'User not found';
          } else if (error.status === 400) {
            this.errorMessage = 'Invalid password';
          } else if (error.status === 403) {
            this.errorMessage = error.error?.message || 'This account is not active.';
          } else {
            this.errorMessage = 'An error occurred while logging in';
          }
      
          console.log('Error during login:', error);
        }
      });
      
    }
  }
}
