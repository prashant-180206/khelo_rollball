// Demo register of teams and rosters, ported from the prototype.
// In production the list comes from GET /teams (see src/services/teamService.ts);
// this copy is the offline / first-run fallback and what the mock server serves.
import type { Player } from '../engine/types';

export interface RegisteredTeam {
  id: string;
  name: string;
  code: string;
  color: string;
  coach: string;
  manager: string;
  players: Player[];
}

const T = (
  id: string, name: string, code: string, color: string, coach: string, manager: string,
  captain: number, starters: number[], roster: [number, string][],
): RegisteredTeam => ({
  id, name, code, color, coach, manager,
  players: roster.map(([j, n]) => ({
    jersey: String(j), name: n, starter: starters.includes(j), gk: j === starters[0], captain: j === captain,
  })),
});

export const REGISTERED_TEAMS: RegisteredTeam[] = [
  T('mah', 'Maharashtra', 'MAH', '#2563EB', 'Vikram Bhosale', 'Anil Raut', 4, [1, 4, 7, 9, 10, 11], [
    [1, 'Aditya Kulkarni'], [4, 'Rohan Patil'], [7, 'Sahil Deshmukh'], [9, 'Omkar Jadhav'], [10, 'Yash Shinde'], [11, 'Pranav More'],
    [12, 'Kunal Pawar'], [13, 'Nikhil Gaikwad'], [14, 'Tejas Salunkhe'], [15, 'Vedant Joshi'], [16, 'Harsh Chavan'], [20, 'Siddharth Kale']]),
  T('kar', 'Karnataka', 'KAR', '#DC2626', 'Ramesh Iyer', 'Prakash Murthy', 5, [1, 3, 5, 8, 10, 17], [
    [1, 'Kiran Gowda'], [3, 'Manoj Shetty'], [5, 'Darshan Hegde'], [8, 'Akash Naik'], [10, 'Suraj Rao'], [17, 'Pavan Kumar'],
    [2, 'Rakesh Bhat'], [6, 'Nitin Poojary'], [12, 'Abhishek Reddy'], [14, 'Santosh Patil'], [18, 'Varun Kamath'], [22, 'Girish Acharya']]),
  T('tn', 'Tamil Nadu', 'TN', '#EA580C', 'S. Raghavan', 'K. Senthil', 8, [1, 2, 8, 9, 11, 14], [
    [1, 'Arun Kumar'], [2, 'Balaji Srinivasan'], [8, 'Karthik Raja'], [9, 'Dinesh Murugan'], [11, 'Vignesh Ravi'], [14, 'Praveen Selvam'],
    [3, 'Ashwin Babu'], [5, 'Gokul Natarajan'], [7, 'Hari Prasad'], [10, 'Saravanan M.'], [15, 'Tamil Selvan'], [21, 'Lokesh Kannan']]),
  T('guj', 'Gujarat', 'GUJ', '#0D9488', 'Mehul Shah', 'Hitesh Patel', 10, [1, 5, 6, 10, 12, 19], [
    [1, 'Jay Mehta'], [5, 'Parth Desai'], [6, 'Dhruv Trivedi'], [10, 'Krunal Joshi'], [12, 'Harsh Vora'], [19, 'Nirav Bhatt'],
    [2, 'Rushil Parikh'], [3, 'Smit Rana'], [8, 'Yash Solanki'], [11, 'Meet Chauhan'], [14, 'Aarav Dave'], [23, 'Kavan Thakkar']]),
  T('pun', 'Punjab', 'PUN', '#7C3AED', 'Gurpreet Sandhu', 'Harjit Gill', 7, [1, 4, 7, 9, 13, 16], [
    [1, 'Arshdeep Singh'], [4, 'Manpreet Brar'], [7, 'Jaskaran Dhillon'], [9, 'Navjot Grewal'], [13, 'Simran Bains'], [16, 'Karan Sidhu'],
    [2, 'Harman Virk'], [5, 'Rajveer Mann'], [8, 'Amrit Pal'], [10, 'Tejinder Kang'], [12, 'Gagan Bhullar'], [20, 'Lovepreet Sohal']]),
  T('del', 'Delhi', 'DEL', '#1F2937', 'Rajesh Khanna', 'Sunil Arora', 11, [1, 3, 6, 11, 15, 18], [
    [1, 'Ishaan Kapoor'], [3, 'Arjun Malhotra'], [6, 'Kabir Sethi'], [11, 'Rohit Chawla'], [15, 'Aman Bhatia'], [18, 'Vivek Taneja'],
    [2, 'Sameer Gupta'], [4, 'Nakul Verma'], [7, 'Ritik Saxena'], [9, 'Dev Chopra'], [14, 'Yuvraj Anand'], [22, 'Ayaan Mehra']]),
];

export const KIT_COLOURS = ['#2563EB', '#DC2626', '#16A34A', '#EA580C', '#7C3AED', '#0D9488', '#1F2937', '#CA8A04', '#9F1239', '#0284C7'];
