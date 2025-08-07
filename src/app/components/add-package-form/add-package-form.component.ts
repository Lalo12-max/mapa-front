import { Component, EventEmitter, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PackageService } from '../../services/package.service';
import { InputTextModule } from 'primeng/inputtext';
import { InputTextarea } from 'primeng/inputtextarea';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-add-package-form',
  standalone: true,
  imports: [CommonModule, FormsModule, InputTextModule, InputTextarea, DropdownModule, ButtonModule],
  templateUrl: './add-package-form.component.html',
  styleUrls: ['./add-package-form.component.css']
})
export class AddPackageFormComponent implements OnInit {
  @Output() packageAdded = new EventEmitter<any>();
  @Output() cancel = new EventEmitter<void>();

  packageData = {
    destinatario: '',
    direccion: '',
    delivery_person_id: null
  };

  deliveries: any[] = [];
  deliveryOptions: any[] = [];
  loading = false;

  constructor(private packageService: PackageService) {}

  ngOnInit() {
    this.loadDeliveries();
  }

  loadDeliveries() {
    this.packageService.getDeliveries().subscribe({
      next: (data) => {
        this.deliveries = data;
        this.deliveryOptions = data.map(delivery => ({
          label: `${delivery.name} - ${delivery.status}`,
          value: delivery.id
        }));
      },
      error: (error) => {
        console.error('Error loading deliveries:', error);
      }
    });
  }

  onSubmit() {
    if (this.packageData.destinatario && this.packageData.direccion && this.packageData.delivery_person_id) {
      this.loading = true;
      
      this.packageService.createPackage(this.packageData).subscribe({
        next: (response) => {
          this.packageAdded.emit(response);
          this.resetForm();
          this.loading = false;
        },
        error: (error) => {
          console.error('Error creating package:', error);
          this.loading = false;
        }
      });
    }
  }

  resetForm() {
    this.packageData = {
      destinatario: '',
      direccion: '',
      delivery_person_id: null
    };
  }

  onCancel() {
    this.resetForm();
    this.cancel.emit();
  }
}