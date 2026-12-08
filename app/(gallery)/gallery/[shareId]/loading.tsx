import PicknnovateLoader from "@/components/admin/picknnovate-loader";

export default function Loading() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-black">
            <PicknnovateLoader />
        </div>
    );
}




// export default function Loading() {
//     return (
//         <div className="flex min-h-screen items-center justify-center bg-black">
//             <div className="flex flex-col items-center gap-4">
//                 <div className="h-12 w-12 animate-spin rounded-full border-4 border-zinc-700 border-t-white" />
//                 <p className="text-sm text-zinc-400">
//                     Loading gallery...
//                 </p>
//             </div>
//         </div>
//     );
// }