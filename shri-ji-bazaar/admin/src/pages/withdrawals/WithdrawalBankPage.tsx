import { Navigate } from 'react-router-dom';

export const WithdrawalBankPage = () => <Navigate replace to="/withdrawal-requests?method=bank" />;

export default WithdrawalBankPage;
