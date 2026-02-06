from django.urls import path
from .views import health, customers, orders

urlpatterns = [
    path("health/", health),
    path("customers/", customers),
    path("orders/", orders),
]
