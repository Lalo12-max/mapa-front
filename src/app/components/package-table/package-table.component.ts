import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { DropdownModule } from 'primeng/dropdown';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ConfirmationService, MessageService } from 'primeng/api';
import { PackageService } from '../../services/package.service';

@Component({
  selector: 'app-package-table',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    TagModule,
    DropdownModule,
    ConfirmDialogModule,
    ToastModule,
    ProgressSpinnerModule
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './package-table.component.html',
  styleUrls: ['./package-table.component.css']
})
export class PackageTableComponent implements OnInit {
  packages: any[] = [];
  loading = true;
  
  statusOptions = [
    { label: 'Pendiente', value: 'pending' },
    { label: 'En tránsito', value: 'in_transit' },
    { label: 'Entregado', value: 'delivered' },
    { label: 'Cancelado', value: 'cancelled' }
  ];

  constructor(
    private packageService: PackageService,
    private confirmationService: ConfirmationService,
    private messageService: MessageService
  ) {}

  ngOnInit() {
    this.loadPackages();
  }

  loadPackages(): void {
    this.loading = true;
    
    this.packageService.getPackages().subscribe({
      next: (packages: any[]) => {
        console.log('📦 Paquetes procesados:', packages);
        
        this.packages = packages.map((pkg: any) => ({
          ...pkg,
          delivery_name: pkg.usuarios?.name || 'No asignado'
        }));
        
        console.log('✅ Paquetes con nombres mapeados:', this.packages);
        this.loading = false;
      },
      error: (error: any) => {
        console.error('Error cargando packages:', error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar los paquetes'
        });
        this.loading = false;
      }
    });
  }

  // Método corregido - ahora recibe string directamente
  onStatusChange(newStatus: string, packageId: number) {
    this.updateStatus(packageId, newStatus);
  }

  updateStatus(packageId: number, newStatus: string) {
    this.packageService.updatePackageStatus(packageId, newStatus).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Estado actualizado correctamente'
        });
        this.loadPackages();
      },
      error: (error) => {
        console.error('Error updating status:', error);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo actualizar el estado'
        });
      }
    });
  }

  deletePackage(packageId: number) {
    this.confirmationService.confirm({
      message: '¿Estás seguro de que quieres eliminar este paquete?',
      header: 'Confirmar eliminación',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí',
      rejectLabel: 'No',
      accept: () => {
        this.packageService.deletePackage(packageId).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Éxito',
              detail: 'Paquete eliminado correctamente'
            });
            this.loadPackages();
          },
          error: (error) => {
            console.error('Error deleting package:', error);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'No se pudo eliminar el paquete'
            });
          }
        });
      }
    });
  }

  getStatusSeverity(status: string): string {
    switch (status) {
      case 'pending': return 'warn';
      case 'in_transit': return 'info';
      case 'delivered': return 'success';
      case 'cancelled': return 'danger';
      default: return 'secondary';
    }
  }

  getStatusText(status: string): string {
    switch (status) {
      case 'pending': return 'Pendiente';
      case 'in_transit': return 'En tránsito';
      case 'delivered': return 'Entregado';
      case 'cancelled': return 'Cancelado';
      default: return status;
    }
  }
}