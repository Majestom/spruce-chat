export interface User {
  id: string;
  name: string;
}

export interface Group {
  id: string;
  name: string;
  createdAt: string;
}

export interface Message {
  id: string;
  groupId: string;
  userId: string;
  content: string;
  createdAt: string;
}
