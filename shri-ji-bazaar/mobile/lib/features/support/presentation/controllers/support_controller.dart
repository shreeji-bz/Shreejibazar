import 'package:flutter/foundation.dart';
import '../../domain/entities/ticket_entity.dart';
import '../../domain/usecases/get_tickets.dart';
import '../../domain/usecases/create_ticket.dart';

class SupportController extends ChangeNotifier {
  final GetTickets getTickets;
  final CreateTicket createTicket;
  SupportController(this.getTickets, this.createTicket);
  List<TicketEntity> tickets = [];
  bool loading = false;
  bool submitting = false;
  String? error;

  Future<void> load() async {
    loading = true; error = null; notifyListeners();
    try { tickets = await getTickets(); } catch (e) { error = e.toString(); }
    loading = false; notifyListeners();
  }

  Future<bool> submit({required String subject, required String category, required String description}) async {
    submitting = true; error = null; notifyListeners();
    try {
      await createTicket(subject: subject, category: category, description: description);
      await load();
      return true;
    } catch (e) { error = e.toString(); return false; }
    finally { submitting = false; notifyListeners(); }
  }
}
