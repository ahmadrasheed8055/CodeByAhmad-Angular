import { Component, inject, Input, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MasterService } from '../../../Shared/master.service';
import { AppUser, IAppUser, RegisterUserDTO } from '../../../Model/AppUsers';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  RequiredValidator,
  Validators,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { response } from 'express';
import { AuthService } from '../../../Shared/auth.service';
import { SnackBarServiceService } from '../../../Shared/snack-bar-service.service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css'],
})
export class RegisterComponent implements OnInit {
  //user object
  constructor(private route: ActivatedRoute) {
    this.user = new AppUser();
  }
  user: AppUser;

  appForm!: FormGroup;

  ngOnInit() {
    this.user.email = localStorage.getItem('userEmail') || '';

    this.appForm = new FormGroup({
      userName: new FormControl('', [
        Validators.required,
        Validators.pattern(/^\s*\S.*\S.*\S\s*$/), // at least 3 characters, not counting spaces
        Validators.maxLength(50),
      ]),
      email: new FormControl(this.user.email),
      role: new FormControl('User', [Validators.required]),
      password: new FormControl('', [
        Validators.required,
        Validators.minLength(6), // Minimum length of 6 characters
        Validators.pattern('^(?=.*[A-Z])(?=.*\\d).+$'), // At least one uppercase letter & one number
      ]),
    });

    this.route.queryParams.subscribe((p) => {
      this.message = p['message'];
    });
  }

  services = inject(MasterService);
  authServices = inject(AuthService);
  message: string = '';
  loginModal: string = '#loginModal';
  router = inject(Router);
  snackMessageService = inject(SnackBarServiceService);
  //user object
  successMessage: string = '';
  hidePassword: boolean = true;
  isSubmitting: boolean = false;
  showSuccess(message: string) {
    this.snackMessageService.showSuccess(message);
  }

  showError(error: string) {
    this.snackMessageService.showError(error);
  }

  addUser() {
    if (this.appForm.invalid || this.isSubmitting) return;
    this.isSubmitting = true;
    const formData = this.appForm.value;
    const userEmail = localStorage.getItem('userEmail');
    const newUser: RegisterUserDTO = {
      Id: 0,
      Username: formData.userName.trim(),
      Email: userEmail || '',
      PasswordHash: formData.password,
      Role: formData.role || 'User',
      Token: this.route.snapshot.queryParamMap.get('token') || ''
    };
    
    this.services.addAppUser(newUser).subscribe(
      (next: any) => {
        this.showSuccess("Your account has been created successfully!");
        
        // Auto login
        this.services.loginUser({ Email: newUser.Email, HashedPassword: newUser.PasswordHash }).subscribe({
          next: (loginResult: any) => {
            sessionStorage.setItem('token', loginResult.token);
            sessionStorage.setItem('appUserId', loginResult.userId.toString());
            this.router.navigate(['/home']).then(() => {
              if (sessionStorage.getItem('appUserId')) {
                this.authServices.setAppUser();
                this.authServices.setAppUserId(Number(sessionStorage.getItem('appUserId')));
                this.authServices.getAllPosts();
              }
              // Close modals if any are open
              const closeBtn = document.querySelector('.btn-close') as HTMLElement;
              if (closeBtn) closeBtn.click();
            });
          },
          error: () => {
            this.showSuccess('Your account is ready. Please log in.');
            this.router.navigate(['/home']);
          }
        });
      },
      (error: any) => {
        this.isSubmitting = false;
        this.showError(error.error?.message || "Your account could not be created. Please try again.");
      }
    );
  }

  logout(){
    sessionStorage.removeItem('appUser');
  }

 

}
