self.addEventListener('push',event=>{
  const d=event.data.json();
  event.waitUntil(self.registration.showNotification(d.title,{
    body:d.body,icon:'/brand/favicon.png',tag:'receipt-'+d.id,data:{id:d.id,status:d.status}
  }));
});
self.addEventListener('notificationclick',event=>{
  if(!event.notification.data)return event.waitUntil(self.clients.openWindow('/#/approvals'));
  const {id,status}=event.notification.data;
  event.notification.close();
  const url=self.location.origin+'/#/approvals?receipt='+encodeURIComponent(id)+'&status='+encodeURIComponent(status);
  event.waitUntil(self.clients.openWindow(url));
});
