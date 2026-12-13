import { Navigate } from 'react-router-dom';

export const WithdrawalQrPage = () => <Navigate replace to="/withdrawal-requests?method=qr" />;

export default WithdrawalQrPage;
